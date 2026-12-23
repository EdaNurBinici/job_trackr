import { AIService } from './ai.service';
import { PDFParserService } from './pdfParser.service';
import { CVFileModel } from '../models/cvFile.model';
import { ApplicationModel } from '../models/application.model';
import {
  ApplicationAnalysisModel,
  CreateApplicationAnalysisDTO,
  ApplicationAnalysis,
} from '../models/applicationAnalysis.model';
import { S3Service } from './s3.service';
import Groq from 'groq-sdk';
import { z } from 'zod';
const FitScoreResponseSchema = z.object({
  fit_score: z.number().int().min(0).max(100),
  strengths: z.array(
    z.object({
      point: z.string().min(1),
      cv_evidence: z.string().min(1),
    })
  ),
  gaps: z.array(
    z.object({
      point: z.string().min(1),
      impact: z.string().min(1),
    })
  ),
  suggestions: z.array(z.string().min(1)),
});
type FitScoreResponse = z.infer<typeof FitScoreResponseSchema>;
export class ApplicationAnalysisService {
  static async analyzeApplication(
    applicationId: string,
    cvFileId: string,
    userId: string,
    language: string = 'tr'
  ): Promise<ApplicationAnalysis> {
    if (!AIService.isConfigured()) {
      throw new Error(
        'AI service is not configured. Please set GROQ_API_KEY in environment variables.'
      );
    }
    const application = await ApplicationModel.findById(userId, applicationId);
    if (!application) {
      throw new Error('Application not found');
    }
    if (!application.jobDescription || application.jobDescription.trim().length < 50) {
      throw new Error(
        'Job description is required and must be at least 50 characters for analysis'
      );
    }
    const existingAnalysis = await ApplicationAnalysisModel.findByApplicationAndJobHash(
      applicationId,
      application.jobDescription
    );
    const cachedLanguage = (existingAnalysis?.aiRawResponse as { language?: string })?.language ?? 'tr';
    if (existingAnalysis && existingAnalysis.cvFileId === cvFileId && cachedLanguage === language) {
      console.log('✅ Cache hit: Returning existing analysis');
      return existingAnalysis;
    }
    const cvFile = await CVFileModel.findById(cvFileId);
    if (!cvFile) {
      throw new Error('CV file not found');
    }
    if (cvFile.userId !== userId) {
      throw new Error('Unauthorized access to CV file');
    }
    if (cvFile.mimeType !== 'application/pdf') {
      throw new Error('Only PDF files can be analyzed');
    }
    const fileBuffer = await S3Service.getFileBuffer(cvFile.s3Key);
    const cvText = await PDFParserService.extractTextFromPDF(fileBuffer);
    const aiResult = await this.callGroqFitScoreAnalysis(cvText, application.jobDescription, language);
    const analysisData: CreateApplicationAnalysisDTO = {
      applicationId,
      cvFileId,
      jobDescription: application.jobDescription,
      fitScore: aiResult.fit_score,
      strengths: aiResult.strengths,
      gaps: aiResult.gaps,
      suggestions: aiResult.suggestions,
      aiRawResponse: { ...aiResult, language },
    };
    const analysis = await ApplicationAnalysisModel.create(analysisData);
    return analysis;
  }
  private static async callGroqFitScoreAnalysis(
    cvText: string,
    jobDescription: string,
    language: string = 'tr'
  ): Promise<FitScoreResponse> {
    const groq = new Groq({
      apiKey: process.env.GROQ_API_KEY,
    });
    const prompt = this.buildFitScorePrompt(cvText, jobDescription, language);
    try {
      const completion = await groq.chat.completions.create({
        messages: [
          {
            role: 'system',
            content: language === 'en'
              ? 'You are an expert HR consultant. You compare CVs with job postings and give accurate fit scores. cv_evidence must quote the CV directly (at least 5 words); leave out strengths without evidence. Be honest about gaps. ALWAYS answer in English.'
              : `Sen uzman bir İK danışmanı ve kariyer koçusun. CV'leri iş ilanlarıyla karşılaştırarak doğru uyum skorları hesaplıyorsun. HER ZAMAN TÜRKÇE cevap ver.
KRİTİK KURALLAR:
1. cv_evidence alanında CV'den DOĞRUDAN alıntı yap (minimum 5 kelime)
2. CV'de kanıt bulamazsan o güçlü yönü strengths listesine ekleme
3. Eksiklikler konusunda dürüst ol - bu adaylara gelişmelerine yardımcı olur
4. Öneriler spesifik ve uygulanabilir olmalı
5. TÜM CEVAPLAR TÜRKÇE OLMALI`,
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        model: 'openai/gpt-oss-120b',
        temperature: 0.2, // Low temperature for consistency
        max_tokens: 3000,
        response_format: { type: 'json_object' },
      });
      const responseText = completion.choices[0]?.message?.content;
      if (!responseText) {
        throw new Error('Empty response from AI');
      }
      const parsed = JSON.parse(responseText);
      const validated = FitScoreResponseSchema.parse(parsed);
      return validated;
    } catch (error) {
      console.error('Groq API error:', error);
      if (error instanceof z.ZodError) {
        console.error('Validation errors:', JSON.stringify(error.issues));
        throw new Error('AI returned invalid response format. Please try again.');
      }
      if (error instanceof Error) {
        if (error.message.includes('API key')) {
          throw new Error('Invalid Groq API key');
        }
        if (error.message.includes('rate limit')) {
          throw new Error('AI service rate limit exceeded. Please try again later.');
        }
      }
      throw new Error('Failed to analyze application. Please try again.');
    }
  }
  private static buildFitScorePrompt(cvText: string, jobDescription: string, language: string = 'tr'): string {
    const languageInstruction = language === 'en' 
      ? 'Respond in English.' 
      : 'Türkçe cevap ver.';
    return `Analyze this CV against the job description and calculate a fit score.
${languageInstruction}
CV:
${cvText}
---
JOB DESCRIPTION:
${jobDescription}
---
Provide a JSON response with this EXACT structure:
{
  "fit_score": <integer 0-100>,
  "strengths": [
    {
      "point": "<specific strength>",
      "cv_evidence": "<EXACT quote from CV proving this, minimum 5 words>"
    }
  ],
  "gaps": [
    {
      "point": "<missing skill or requirement>",
      "impact": "<why this matters for the role>"
    }
  ],
  "suggestions": [
    "<specific actionable suggestion to improve CV>"
  ]
}
SCORING GUIDE:
- 90-100: Exceptional match, all key requirements met with strong evidence
- 75-89: Strong match, most requirements met
- 60-74: Good match, core requirements met but some gaps
- 40-59: Moderate match, significant gaps in key areas
- 0-39: Poor match, major requirements missing
REQUIREMENTS:
1. cv_evidence MUST be EXACT quotes from CV (minimum 5 words)
2. Include 3-5 strengths with evidence
3. Include 2-4 gaps (be honest)
4. Include 3-5 actionable suggestions
5. Be objective and constructive
6. ${languageInstruction}`;
  }
  static async getAnalysis(
    applicationId: string,
    userId: string
  ): Promise<ApplicationAnalysis | null> {
    const application = await ApplicationModel.findById(userId, applicationId);
    if (!application) {
      throw new Error('Application not found');
    }
    return ApplicationAnalysisModel.findByApplicationId(applicationId);
  }
  static async listUserAnalyses(userId: string, limit: number = 50): Promise<ApplicationAnalysis[]> {
    return ApplicationAnalysisModel.findByUserId(userId, limit);
  }
  static async getUserStats(userId: string) {
    return ApplicationAnalysisModel.getUserStats(userId);
  }
}
