import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api, { applicationsApi } from '../services/api';
import type { Application } from '../types';
import Icon from '../components/Icon';
import { useLanguage } from '../context/LanguageContext';
interface CVFile {
  id: string;
  fileName: string;
}
interface AnalysisResult {
  id: string;
  matchScore: number;
  missingSkills: string[];
  recommendations: string[];
  createdAt: string;
}
export default function CVAnalysis() {
  const { user: _user } = useAuth();
  const { tx, locale, language } = useLanguage();
  const [cvFiles, setCvFiles] = useState<CVFile[]>([]);
  const [hiddenCvs, setHiddenCvs] = useState<string[]>([]);
  const [selectedCVId, setSelectedCVId] = useState('');
  const [applications, setApplications] = useState<Application[]>([]);
  const [selectedAppId, setSelectedAppId] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [jobUrl, setJobUrl] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState('');
  const [jobId, setJobId] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<string>('idle');
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    loadCVs();
    applicationsApi.getAll({ pageSize: 100 })
      .then((res) => setApplications(res.data.data || []))
      .catch((err) => console.error('Failed to load applications:', err));
  }, []);
  // Fills the form from a saved application so the posting is not pasted by hand.
  const handleSelectApplication = (id: string) => {
    setSelectedAppId(id);
    const app = applications.find((a) => a.id === id);
    if (!app) return;
    setJobDescription(app.jobDescription || '');
    setJobUrl(app.sourceLink || '');
    if (app.cvFileId && cvFiles.some((cv) => cv.id === app.cvFileId)) setSelectedCVId(app.cvFileId);
    setResult(null);
    setError('');
  };
  const loadCVs = async () => {
    try {
      const response = await api.get('/cv/user/list');
      const pdfFiles = response.data.data.filter(
        (cv: any) => cv.mimeType === 'application/pdf'
      );
      setCvFiles(pdfFiles);
      setHiddenCvs(
        response.data.data
          .filter((cv: any) => cv.mimeType !== 'application/pdf')
          .map((cv: any) => cv.fileName)
      );
    } catch (err: any) {
      setError(tx('CV listesi yüklenemedi', 'Could not load your CV list'));
    }
  };
  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCVId) {
      setError(tx('Lütfen bir CV seçin', 'Please select a CV'));
      return;
    }
    if (jobDescription.trim().length < 50) {
      setError(tx('İş ilanı açıklaması en az 50 karakter olmalıdır', 'The job description must be at least 50 characters'));
      return;
    }
    try {
      setAnalyzing(true);
      setError('');
      setResult(null);
      setJobId(null);
      setJobStatus('idle');
      setProgress(0);
      const response = await api.post('/cv-analysis', {
        cvFileId: selectedCVId,
        jobDescription: jobDescription.trim(),
        jobUrl: jobUrl.trim() || undefined,
        language,
      });
      if (response.status === 202 && response.data.data.jobId) {
        const newJobId = response.data.data.jobId;
        setJobId(newJobId);
        setJobStatus('queued');
        startPolling(newJobId);
      } else {
        setResult(response.data.data);
        setAnalyzing(false);
      }
    } catch (err: any) {
      setError(
        err.response?.data?.error?.message ||
          tx('Analiz yapılamadı. Lütfen tekrar deneyin.', 'Analysis failed. Please try again.')
      );
      setAnalyzing(false);
    }
  };
  const startPolling = (jobId: string) => {
    const pollInterval = setInterval(async () => {
      try {
        const statusRes = await api.get(`/cv-analysis/job/${jobId}`);
        const { state, progress: jobProgress, result: jobResult, failedReason } = statusRes.data.data;
        setJobStatus(state);
        setProgress(jobProgress || 0);
        if (state === 'completed') {
          clearInterval(pollInterval);
          setResult(jobResult);
          setAnalyzing(false);
          setJobStatus('completed');
        } else if (state === 'failed') {
          clearInterval(pollInterval);
          setError(failedReason || tx('Analiz başarısız oldu. Lütfen tekrar deneyin.', 'Analysis failed. Please try again.'));
          setAnalyzing(false);
          setJobStatus('failed');
        }
      } catch (err: any) {
        clearInterval(pollInterval);
        setError(tx('Job durumu alınamadı. Lütfen sayfayı yenileyin.', 'Could not read the job status. Please refresh the page.'));
        setAnalyzing(false);
      }
    }, 2000); // Poll every 2 seconds
    setTimeout(() => {
      clearInterval(pollInterval);
      if (analyzing) {
        setError(tx('Analiz çok uzun sürdü. Lütfen tekrar deneyin.', 'The analysis took too long. Please try again.'));
        setAnalyzing(false);
      }
    }, 300000);
  };
  const getScoreColor = (score: number) => {
    if (score >= 80) return '#28a745';
    if (score >= 60) return '#ffc107';
    return '#dc3545';
  };
  return (
    <div className="space-y-6">
      {}
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white"><Icon name="brain" className="w-[1.1em] h-[1.1em] mr-1.5" />{tx('AI CV Analizi', 'AI CV Analysis')}</h1>
        <p className="mt-1 text-gray-600 dark:text-gray-400">{tx("CV'nizi iş ilanıyla karşılaştırın ve eşleşme puanınızı öğrenin!", 'Compare your CV with a job posting and get your match score!')}</p>
      </div>
      {}
      <div className="card p-6">
        <form onSubmit={handleAnalyze} className="space-y-5">
          {}
          <div>
            <label className="block mb-2 font-bold text-gray-900 dark:text-white">
              {tx('CV Seçin (Sadece PDF)', 'Select a CV (PDF only)')}
            </label>
            <select
              value={selectedCVId}
              onChange={(e) => setSelectedCVId(e.target.value)}
              required
              disabled={analyzing}
              className="w-full px-4 py-2.5 text-base rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white disabled:opacity-50"
            >
              <option value="">{tx('-- CV Seçin --', '-- Select a CV --')}</option>
              {cvFiles.map((cv) => (
                <option key={cv.id} value={cv.id}>
                  {cv.fileName}
                </option>
              ))}
            </select>
            {hiddenCvs.length > 0 && (
              <p className="mt-2 text-sm text-amber-700 dark:text-amber-300">
                {tx(`${hiddenCvs.length} CV PDF olmadığı için burada listelenmiyor: ${hiddenCvs.join(', ')}. AI analizi yalnızca PDF destekler, bu dosyanın PDF halini CV Yönetimi sayfasından yükleyin.`, `${hiddenCvs.length} file(s) are hidden because they are not PDF: ${hiddenCvs.join(', ')}. AI analysis supports PDF only, please upload a PDF version.`)}
              </p>
            )}
            {cvFiles.length === 0 && (
              <p className="text-gray-600 dark:text-gray-400 text-sm mt-1">
                {tx('Henüz PDF CV yüklemediniz. Önce CV Yönetimi sayfasından PDF formatında CV yükleyin.', 'You have not uploaded a PDF CV yet. Upload one on the My CVs page first.')}
              </p>
            )}
          </div>
          {applications.length > 0 && (
            <div>
              <label className="block mb-2 font-bold text-gray-900 dark:text-white">
                {tx('Kayıtlı Başvurudan Seç (Opsiyonel)', 'Pick a Saved Application (optional)')}
              </label>
              <select
                value={selectedAppId}
                onChange={(e) => handleSelectApplication(e.target.value)}
                disabled={analyzing}
                className="w-full px-4 py-2.5 text-base rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white disabled:opacity-50"
              >
                <option value="">{tx('-- Elle yapıştıracağım --', '-- I will paste it myself --')}</option>
                {applications.map((app) => (
                  <option key={app.id} value={app.id} disabled={!app.jobDescription}>
                    {app.companyName} · {app.position}
                    {!app.jobDescription && tx(' (ilan açıklaması yok)', ' (no job description)')}
                  </option>
                ))}
              </select>
            </div>
          )}
          {}
          <div>
            <label className="block mb-2 font-bold text-gray-900 dark:text-white">
              {tx('İş İlanı Açıklaması (Min 50 karakter)', 'Job Description (min. 50 characters)')}
            </label>
            <textarea
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              required
              minLength={50}
              disabled={analyzing}
              rows={10}
              placeholder={tx('İş ilanının tamamını buraya yapıştırın...', 'Paste the full job posting here...')}
              className="w-full px-4 py-2.5 text-base rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 disabled:opacity-50"
            />
            <p className="text-gray-600 dark:text-gray-400 text-sm mt-1">
              {jobDescription.length} / 50 {tx('karakter', 'characters')}
            </p>
          </div>
          {}
          <div>
            <label className="block mb-2 font-bold text-gray-900 dark:text-white">
              {tx('İlan URL (Opsiyonel)', 'Job URL (optional)')}
            </label>
            <input
              type="url"
              value={jobUrl}
              onChange={(e) => setJobUrl(e.target.value)}
              disabled={analyzing}
              placeholder="https://..."
              className="w-full px-4 py-2.5 text-base rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 disabled:opacity-50"
            />
          </div>
          {}
          <button
            type="submit"
            disabled={analyzing || cvFiles.length === 0}
            className={`w-full px-8 py-4 text-lg font-bold rounded transition-all ${
              analyzing || cvFiles.length === 0
                ? 'bg-gray-400 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700 transform hover:scale-105'
            } text-white`}
          >
            {analyzing ? (
              jobStatus === 'queued' ? tx('Sırada Bekliyor...', 'Waiting in queue...') :
              jobStatus === 'active' ? tx(`Analiz Ediliyor... ${progress}%`, `Analyzing... ${progress}%`) :
              tx('Analiz Ediliyor...', 'Analyzing...')
            ) : tx('Analiz Et', 'Analyze')}
          </button>
        </form>
        {}
        {analyzing && jobId && (
          <div className="mt-5">
            <div className="w-full h-8 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all duration-300 flex items-center justify-center text-white font-bold text-sm"
                style={{ width: `${progress}%` }}
              >
                {progress > 0 && `${progress}%`}
              </div>
            </div>
            <p className="text-center mt-2 text-gray-600 dark:text-gray-400 text-sm">
              Job ID: {jobId}
            </p>
          </div>
        )}
      </div>
      {}
      {error && (
        <div className="p-4 bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-400 rounded-lg border border-red-300 dark:border-red-800 flex items-start space-x-2">
          <span><Icon name="x" /></span>
          <span>{error}</span>
        </div>
      )}
      {}
      {result && (
        <div className="space-y-6">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white"><Icon name="chart" className="w-[1.1em] h-[1.1em] mr-1.5" />{tx('Analiz Sonuçları', 'Analysis Results')}</h2>
          {}
          <div
            className="card p-8 text-center"
            style={{ borderColor: getScoreColor(result.matchScore), borderWidth: '2px' }}
          >
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-3">{tx('Eşleşme Puanı', 'Match Score')}</h3>
            <div
              className="text-7xl font-black mb-2"
              style={{ color: getScoreColor(result.matchScore) }}
            >
              {result.matchScore}
            </div>
            <div className="text-2xl text-gray-600 dark:text-gray-400 mb-4">/ 100</div>
            <div
              className="inline-block px-6 py-3 rounded-lg font-bold text-gray-900 dark:text-white"
              style={{ backgroundColor: getScoreColor(result.matchScore) + '30' }}
            >
              {result.matchScore >= 80 && tx('Mükemmel eşleşme!', 'Excellent match!')}
              {result.matchScore >= 60 && result.matchScore < 80 && tx('İyi eşleşme', 'Good match')}
              {result.matchScore < 60 && tx('Geliştirme alanları var', 'Room for improvement')}
            </div>
          </div>
          {}
          {result.missingSkills.length > 0 && (
            <div className="card p-6">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4"><Icon name="x" className="w-[1.1em] h-[1.1em] mr-1.5" />{tx('Eksik Beceriler', 'Missing Skills')}</h3>
              <div className="flex flex-wrap gap-2">
                {result.missingSkills.map((skill, index) => (
                  <span
                    key={index}
                    className="px-4 py-2 bg-red-600 text-white rounded-full text-sm font-medium"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}
          {}
          {result.recommendations.length > 0 && (
            <div className="card p-6">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4"><Icon name="lightbulb" className="w-[1.1em] h-[1.1em] mr-1.5" />{tx('İyileştirme Önerileri', 'Recommendations')}</h3>
              <ul className="space-y-3 text-gray-700 dark:text-gray-300">
                {result.recommendations.map((rec, index) => (
                  <li key={index} className="flex items-start">
                    <span className="text-blue-600 dark:text-blue-400 mr-2">•</span>
                    <span>{rec}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-gray-600 dark:text-gray-400 text-sm">
            {tx('Analiz tarihi', 'Analyzed on')}: {new Date(result.createdAt).toLocaleString(locale)}
          </p>
        </div>
      )}
    </div>
  );
}
