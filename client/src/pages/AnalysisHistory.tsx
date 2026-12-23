import { useLanguage } from '../context/LanguageContext';
import { useState, useEffect } from 'react';
import api from '../services/api';
import Icon from '../components/Icon';
interface Analysis {
  id: string;
  cvFileId: string;
  matchScore: number;
  jobUrl?: string;
  createdAt: string;
}
interface AnalysisDetail {
  id: string;
  cvFileId: string;
  jobDescription: string;
  jobUrl?: string;
  matchScore: number;
  missingSkills: string[];
  recommendations: string[];
  createdAt: string;
}
export default function AnalysisHistory() {
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const { tx, locale } = useLanguage();
  const [selectedAnalysis, setSelectedAnalysis] = useState<AnalysisDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 5;
  const totalPages = Math.max(1, Math.ceil(analyses.length / pageSize));
  // Deleting the last card of the last page falls back to the previous page
  const currentPage = Math.min(page, totalPages);
  const firstIndex = (currentPage - 1) * pageSize;
  useEffect(() => {
    loadAnalyses();
  }, []);
  const loadAnalyses = async () => {
    try {
      setLoading(true);
      const response = await api.get('/cv-analysis/user/list');
      setAnalyses(response.data.data);
      setError('');
    } catch (err: any) {
      setError(tx('Analiz geçmişi yüklenemedi', 'Could not load your analysis history'));
    } finally {
      setLoading(false);
    }
  };
  const handleView = async (analysisId: string) => {
    if (selectedAnalysis?.id === analysisId) {
      setSelectedAnalysis(null);
      return;
    }
    try {
      const response = await api.get(`/cv-analysis/${analysisId}`);
      setSelectedAnalysis(response.data.data);
    } catch (err: any) {
      setError(tx('Analiz detayı yüklenemedi', 'Could not load the analysis'));
    }
  };
  const handleDelete = async (analysisId: string) => {
    if (!confirm(tx('Bu analizi silmek istediğinize emin misiniz?', 'Are you sure you want to delete this analysis?'))) {
      return;
    }
    try {
      await api.delete(`/cv-analysis/${analysisId}`);
      loadAnalyses();
      if (selectedAnalysis?.id === analysisId) {
        setSelectedAnalysis(null);
      }
    } catch (err: any) {
      setError(tx('Analiz silinemedi', 'Could not delete the analysis'));
    }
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
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white"><Icon name="library" className="w-[1.1em] h-[1.1em] mr-1.5" />{tx('Analiz Geçmişi', 'Analysis History')}</h1>
        <p className="mt-1 text-gray-600 dark:text-gray-400">{tx('Geçmiş CV analizlerinizi görüntüleyin', 'View your past CV analyses')}</p>
      </div>
      {error && (
        <div className="p-4 bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-400 rounded-lg border border-red-300 dark:border-red-800">
          <Icon name="x" className="w-[1.1em] h-[1.1em] mr-1.5" />{error}
        </div>
      )}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {}
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">{tx('Analizler', 'Analyses')} ({analyses.length})</h2>
          {loading ? (
            <div className="flex items-center justify-center h-32">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
          ) : analyses.length === 0 ? (
            <div className="card p-12 text-center">
              <div className="w-16 h-16 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-3xl"><Icon name="chart" /></span>
              </div>
              <p className="text-gray-600 dark:text-gray-400">{tx('Henüz analiz yapmadınız.', 'You have not run an analysis yet.')}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {analyses.slice(firstIndex, firstIndex + pageSize).map((analysis, index) => (
                <div
                  key={analysis.id}
                  className={`card p-5 cursor-pointer transition-all duration-200 hover:scale-[1.02] ${
                    selectedAnalysis?.id === analysis.id
                      ? 'ring-2 ring-blue-500 dark:ring-blue-400'
                      : ''
                  }`}
                  onClick={() => handleView(analysis.id)}
                >
                  <div className="flex justify-between items-center">
                    <span className="mr-4 text-xs tabular-nums text-gray-400 dark:text-gray-500">{firstIndex + index + 1}</span>
                    <div className="flex-1">
                      <div
                        className="text-4xl font-bold mb-2"
                        style={{ color: getScoreColor(analysis.matchScore) }}
                      >
                        {analysis.matchScore}
                      </div>
                      <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                        <Icon name="calendar" className="w-[1.1em] h-[1.1em] mr-1.5" />{new Date(analysis.createdAt).toLocaleDateString(locale)}
                      </p>
                      {analysis.jobUrl && (
                        <p className="text-xs text-gray-500 dark:text-gray-500 break-all">
                          <Icon name="link" className="w-[1.1em] h-[1.1em] mr-1.5" />{analysis.jobUrl.substring(0, 40)}...
                        </p>
                      )}
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(analysis.id);
                      }}
                      className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors text-sm font-medium"
                    >
                      {tx('Sil', 'Delete')}
                    </button>
                  </div>
                </div>
              ))}
              {totalPages > 1 && (
                <div className="flex justify-center flex-wrap gap-1 pt-2">
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                    <button
                      key={n}
                      onClick={() => setPage(n)}
                      aria-current={n === currentPage ? 'page' : undefined}
                      className={`min-w-8 px-2 py-1 rounded-lg text-sm font-medium transition-colors ${
                        n === currentPage
                          ? 'bg-indigo-600 text-white'
                          : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
        {}
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">{tx('Detaylar', 'Details')}</h2>
          {!selectedAnalysis ? (
            <div className="card p-12 text-center">
              <div className="w-16 h-16 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-3xl"><Icon name="eye" /></span>
              </div>
              <p className="text-gray-600 dark:text-gray-400">{tx('Detayları görmek için bir analiz seçin', 'Select an analysis to see its details')}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {}
              <div
                className="card p-6 text-center"
                style={{ borderColor: getScoreColor(selectedAnalysis.matchScore), borderWidth: '2px' }}
              >
                <div
                  className="text-5xl font-bold"
                  style={{ color: getScoreColor(selectedAnalysis.matchScore) }}
                >
                  {selectedAnalysis.matchScore} / 100
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">{tx('Uyum Skoru', 'Match Score')}</p>
              </div>
              {}
              <div className="card p-5">
                <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-3"><Icon name="clipboard" className="w-[1.1em] h-[1.1em] mr-1.5" />{tx('İş İlanı', 'Job Posting')}</h3>
                <p className="max-h-40 overflow-auto text-sm text-gray-600 dark:text-gray-400 whitespace-pre-wrap mb-3">
                  {selectedAnalysis.jobDescription}
                </p>
                {selectedAnalysis.jobUrl && (
                  <a
                    href={selectedAnalysis.jobUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 dark:text-blue-400 hover:underline text-sm inline-flex items-center"
                  >
                    <Icon name="link" className="w-[1.1em] h-[1.1em] mr-1.5" />{tx('İlanı Görüntüle', 'View Posting')}
                  </a>
                )}
              </div>
              {}
              {selectedAnalysis.missingSkills.length > 0 && (
                <div className="card p-5">
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-3"><Icon name="x" className="w-[1.1em] h-[1.1em] mr-1.5" />{tx('Eksik Beceriler', 'Missing Skills')}</h3>
                  <div className="flex flex-wrap gap-2">
                    {selectedAnalysis.missingSkills.map((skill, index) => (
                      <span
                        key={index}
                        className="px-3 py-1.5 bg-red-600 text-white rounded-full text-xs font-medium"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {}
              {selectedAnalysis.recommendations.length > 0 && (
                <div className="card p-5">
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-3"><Icon name="lightbulb" className="w-[1.1em] h-[1.1em] mr-1.5" />{tx('Öneriler', 'Recommendations')}</h3>
                  <ul className="space-y-2 text-sm text-gray-700 dark:text-gray-300">
                    {selectedAnalysis.recommendations.map((rec, index) => (
                      <li key={index} className="flex items-start">
                        <span className="text-blue-600 dark:text-blue-400 mr-2">•</span>
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
