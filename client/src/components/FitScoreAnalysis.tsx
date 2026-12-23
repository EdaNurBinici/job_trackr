import { useLanguage } from '../context/LanguageContext';
import { useState } from 'react';
import confetti from 'canvas-confetti';
import { applicationAnalysisApi } from '../services/api';
import type { ApplicationAnalysis } from '../types';
import Icon from './Icon';
interface FitScoreAnalysisProps {
  applicationId: string;
  cvFileId?: string;
}
export default function FitScoreAnalysis({ applicationId, cvFileId }: FitScoreAnalysisProps) {
  const [analysis, setAnalysis] = useState<ApplicationAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { tx, language } = useLanguage();
  const handleAnalyze = async () => {
    if (!cvFileId) {
      setError(tx('Lütfen bir CV seçin', 'Please select a CV'));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await applicationAnalysisApi.analyzeApplication(applicationId, cvFileId, language);
      const analysisData = response.data.data || response.data;
      setAnalysis(analysisData);
      if (analysisData.fitScore >= 85) {
        triggerConfetti();
      }
    } catch (err: any) {
      setError(err.response?.data?.error || tx('Bir hata oluştu', 'Something went wrong'));
    } finally {
      setLoading(false);
    }
  };
  const triggerConfetti = () => {
    const duration = 3000;
    const animationEnd = Date.now() + duration;
    const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 9999 };
    function randomInRange(min: number, max: number) {
      return Math.random() * (max - min) + min;
    }
    const interval: any = setInterval(function() {
      const timeLeft = animationEnd - Date.now();
      if (timeLeft <= 0) {
        return clearInterval(interval);
      }
      const particleCount = 50 * (timeLeft / duration);
      confetti({
        ...defaults,
        particleCount,
        origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 }
      });
      confetti({
        ...defaults,
        particleCount,
        origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 }
      });
    }, 250);
  };
  const getFitScoreColor = (score: number) => {
    if (score >= 75) return 'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/30 border-green-200 dark:border-green-800';
    if (score >= 60) return 'text-yellow-600 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-900/30 border-yellow-200 dark:border-yellow-800';
    return 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-800';
  };
  const getFitScoreLabel = (score: number) => {
    if (score >= 90) return tx('Mükemmel Eşleşme', 'Excellent Match');
    if (score >= 75) return tx('Güçlü Eşleşme', 'Strong Match');
    if (score >= 60) return tx('İyi Eşleşme', 'Good Match');
    if (score >= 40) return tx('Orta Eşleşme', 'Fair Match');
    return tx('Zayıf Eşleşme', 'Weak Match');
  };
  return (
    <div className="space-y-4">
      {}
      {!analysis && (
        <button
          onClick={handleAnalyze}
          disabled={loading || !cvFileId}
          className="w-full px-6 py-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:from-gray-400 disabled:to-gray-500 disabled:cursor-not-allowed text-white text-lg font-bold rounded-lg transition-all transform hover:scale-105 shadow-lg"
        >
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/>
              </svg>
              {tx(tx('Analiz Ediliyor...', 'Analyzing...'), 'Analyzing...')}
            </span>
          ) : (
            tx('Analiz Et', 'Analyze')
          )}
        </button>
      )}
      {}
      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-900/30 border-2 border-red-200 dark:border-red-800 rounded-lg">
          <p className="text-red-700 dark:text-red-400 font-medium"><Icon name="x" className="w-[1.1em] h-[1.1em] mr-1.5" />{error}</p>
        </div>
      )}
      {}
      {analysis && (
        <div className="space-y-4 animate-fadeIn">
          {}
          <div className={`p-6 rounded-xl border-4 shadow-lg ${getFitScoreColor(analysis.fitScore)} relative overflow-hidden`}>
            {analysis.fitScore >= 85 && (
              <div className="absolute top-2 right-2 animate-bounce">
                <span className="text-4xl"><Icon name="party" /></span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-2xl font-bold mb-1">{tx('Uyum Skoru', 'Fit Score')}</h3>
                <p className="text-lg opacity-90">{getFitScoreLabel(analysis.fitScore)}</p>
                {analysis.fitScore >= 85 && (
                  <p className="text-sm font-semibold mt-2 animate-pulse">
                    <Icon name="star" className="w-[1.1em] h-[1.1em] mr-1.5" />{tx('Harika! Mükemmel bir eşleşme!', 'Great! An excellent match!')}
                  </p>
                )}
              </div>
              <div className="text-7xl font-black">{analysis.fitScore}</div>
            </div>
          </div>
          {}
          {analysis.strengths.length > 0 && (
            <div className="bg-white dark:bg-gray-800 rounded-xl border-2 border-green-200 dark:border-green-800 p-6 shadow-md">
              <h4 className="text-xl font-bold text-green-800 dark:text-green-400 mb-4 flex items-center gap-2">
                <Icon name="check" className="w-[1.1em] h-[1.1em] mr-1.5" />{tx('Güçlü Yönler', 'Strengths')} ({analysis.strengths.length})
              </h4>
              <div className="space-y-3">
                {analysis.strengths.map((strength, index) => (
                  <div key={index} className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg border-l-4 border-green-500 dark:border-green-600">
                    <p className="font-semibold text-green-900 dark:text-green-300 mb-2">{strength.point}</p>
                    <p className="text-sm text-gray-700 dark:text-gray-300 italic bg-white dark:bg-gray-700 p-3 rounded border border-green-200 dark:border-green-800">
                      <Icon name="message" className="w-[1.1em] h-[1.1em] mr-1.5" />"{strength.cv_evidence}"
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
          {}
          {analysis.gaps.length > 0 && (
            <div className="bg-white dark:bg-gray-800 rounded-xl border-2 border-orange-200 dark:border-orange-800 p-6 shadow-md">
              <h4 className="text-xl font-bold text-orange-800 dark:text-orange-400 mb-4 flex items-center gap-2">
                <Icon name="alert" className="w-[1.1em] h-[1.1em] mr-1.5" />{tx('Gelişim Alanları', 'Areas to Improve')} ({analysis.gaps.length})
              </h4>
              <div className="space-y-3">
                {analysis.gaps.map((gap, index) => (
                  <div key={index} className="bg-orange-50 dark:bg-orange-900/20 p-4 rounded-lg border-l-4 border-orange-500 dark:border-orange-600">
                    <p className="font-semibold text-orange-900 dark:text-orange-300 mb-2">{gap.point}</p>
                    <p className="text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 p-3 rounded border border-orange-200 dark:border-orange-800">
                      <Icon name="pin" className="w-[1.1em] h-[1.1em] mr-1.5" />{gap.impact}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
          {}
          {analysis.suggestions.length > 0 && (
            <div className="bg-white dark:bg-gray-800 rounded-xl border-2 border-blue-200 dark:border-blue-800 p-6 shadow-md">
              <h4 className="text-xl font-bold text-blue-800 dark:text-blue-400 mb-4 flex items-center gap-2">
                <Icon name="lightbulb" className="w-[1.1em] h-[1.1em] mr-1.5" />{tx('AI Önerileri', 'AI Suggestions')} ({analysis.suggestions.length})
              </h4>
              <ul className="space-y-3">
                {analysis.suggestions.map((suggestion, index) => (
                  <li key={index} className="flex items-start gap-3 bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg">
                    <span className="text-blue-600 dark:text-blue-400 text-xl font-bold">{index + 1}.</span>
                    <span className="text-gray-800 dark:text-gray-300 flex-1">{suggestion}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {}
          <button
            onClick={handleAnalyze}
            disabled={loading}
            className="w-full px-6 py-3 bg-gray-600 hover:bg-gray-700 disabled:bg-gray-400 text-white rounded-lg transition font-medium"
          >
            {loading ? tx('Analiz Ediliyor...', 'Analyzing...') : tx('Yeniden Analiz Et', 'Analyze Again')}
          </button>
        </div>
      )}
    </div>
  );
}
