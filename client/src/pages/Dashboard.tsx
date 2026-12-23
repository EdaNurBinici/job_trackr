import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { dashboardApi, applicationsApi } from '../services/api';
import type { DashboardStats, Application } from '../types';
import AddJobByLink from '../components/AddJobByLink';
import Icon from '../components/Icon';
import { useLanguage } from '../context/LanguageContext';
export const Dashboard = () => {
  const { tx, locale } = useLanguage();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentActivity, setRecentActivity] = useState<Application[]>([]);
  const [upcomingReminders, setUpcomingReminders] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalStatus, setModalStatus] = useState<string>('');
  const [modalApplications, setModalApplications] = useState<Application[]>([]);
  const [modalLoading, setModalLoading] = useState(false);
  useEffect(() => {
    loadDashboard();
    const handleFocus = () => {
      loadDashboard();
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, []);
  const loadDashboard = async () => {
    try {
      const [statsRes, activityRes] = await Promise.all([
        dashboardApi.getStats(),
        dashboardApi.getActivity(),
      ]);
      setStats(statsRes.data.data);
      // En yeni 8 başvuru; hatırlatmalar için tüm liste kullanılır (yalnızca son 7 günü değil)
      setRecentActivity(activityRes.data.data.slice(0, 8));
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
      const reminders = activityRes.data.data.filter((app: Application) => {
        if (!app.reminderDate) return false;
        const reminderDate = new Date(app.reminderDate);
        return reminderDate >= today && reminderDate <= nextWeek;
      }).sort((a: Application, b: Application) => 
        new Date(a.reminderDate!).getTime() - new Date(b.reminderDate!).getTime()
      );
      setUpcomingReminders(reminders);
    } catch (error) {
      console.error('Failed to load dashboard:', error);
    } finally {
      setLoading(false);
    }
  };
  const openModal = async (status: string) => {
    setModalStatus(status);
    setModalOpen(true);
    setModalLoading(true);
    try {
      const response = await applicationsApi.getAll({ status: status as any });
      setModalApplications(response.data.data);
    } catch (error) {
      console.error('Failed to load applications:', error);
    } finally {
      setModalLoading(false);
    }
  };
  const closeModal = () => {
    setModalOpen(false);
    setModalApplications([]);
  };
  const handleDelete = async (id: string) => {
    if (!confirm(tx('Bu başvuruyu silmek istediğinizden emin misiniz?', 'Are you sure you want to delete this application?'))) return;
    try {
      await applicationsApi.delete(id);
      setModalApplications(modalApplications.filter(app => app.id !== id));
      loadDashboard(); // Refresh stats
    } catch (error) {
      console.error('Failed to delete application:', error);
      alert(tx('Silme işlemi başarısız oldu', 'Delete failed'));
    }
  };
  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }
  const statCards = [
    {
      title: tx('Toplam Başvuru', 'Total Applications'),
      value: stats?.total || 0,
      icon: 'chart',
      color: 'from-blue-500 to-blue-600',
      bgColor: 'bg-blue-50 dark:bg-indigo-500/10',
      textColor: 'text-blue-600 dark:text-indigo-300',
      filterStatus: '',
    },
    {
      title: tx('Mülakat', 'Interviews'),
      value: stats?.interview || 0,
      icon: 'briefcase',
      color: 'from-yellow-500 to-yellow-600',
      bgColor: 'bg-yellow-50 dark:bg-amber-500/10',
      textColor: 'text-yellow-600',
      filterStatus: 'Interview',
    },
    {
      title: tx('Teklif', 'Offers'),
      value: stats?.offer || 0,
      icon: 'party',
      color: 'from-green-500 to-green-600',
      bgColor: 'bg-green-50 dark:bg-emerald-500/10',
      textColor: 'text-green-600 dark:text-emerald-300',
      filterStatus: 'Offer',
    },
    {
      title: tx('Reddedildi', 'Rejected'),
      value: stats?.rejected || 0,
      icon: 'x',
      color: 'from-red-500 to-red-600',
      bgColor: 'bg-red-50 dark:bg-red-500/10',
      textColor: 'text-red-600 dark:text-red-300',
      filterStatus: 'Rejected',
    },
  ];
  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      'Applied': tx('Başvuruldu', 'Applied'),
      'Interview': tx('Mülakat', 'Interview'),
      'Offer': tx('Teklif', 'Offer'),
      'Rejected': tx('Reddedildi', 'Rejected'),
    };
    return labels[status] || status;
  };
  const getStatusBadge = (status: string) => {
    const badges: Record<string, string> = {
      Applied: 'bg-blue-100 text-blue-700 dark:text-indigo-300 dark:bg-indigo-500/20',
      Interview: 'bg-yellow-100 text-yellow-700 dark:text-amber-300 dark:bg-amber-500/20',
      Offer: 'bg-green-100 text-green-700 dark:text-emerald-300 dark:bg-emerald-500/20',
      Rejected: 'bg-red-100 text-red-700 dark:text-red-300 dark:bg-red-500/20',
    };
    return badges[status] || 'bg-gray-100 text-gray-700 dark:text-slate-300 dark:bg-white/10';
  };
  return (
    <div className="space-y-8">
      {}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
          <p className="mt-1 text-gray-600 dark:text-gray-400">{tx('İş başvurularınızın özeti', 'Your job search at a glance')}</p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <button
            onClick={loadDashboard}
            disabled={loading}
            className="btn-secondary flex items-center justify-center space-x-2"
            title={tx('Yenile', 'Refresh')}
          >
            <span className={loading ? 'animate-spin' : ''}><Icon name="refresh" /></span>
            <span>{tx('Yenile', 'Refresh')}</span>
          </button>
          <Link
            to="/applications/new"
            className="btn-primary flex items-center justify-center space-x-2"
          >
            <span><Icon name="plus" /></span>
            <span>{tx('Yeni Başvuru', 'New Application')}</span>
          </Link>
        </div>
      </div>
      {}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((card, index) => (
          <button
            key={index}
            onClick={() => card.filterStatus && openModal(card.filterStatus)}
            className="card p-6 hover:scale-105 transition-transform duration-200 cursor-pointer text-left"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600 dark:text-gray-400 mb-1">{card.title}</p>
                <p className="text-3xl font-bold text-gray-900 dark:text-white">{card.value}</p>
              </div>
              <div className={`w-14 h-14 ${card.bgColor} rounded-xl flex items-center justify-center`}>
                <Icon name={card.icon} className={`w-7 h-7 ${card.textColor}`} />
              </div>
            </div>
            <div className={`mt-4 h-2 bg-gradient-to-r ${card.color} rounded-full`}></div>
          </button>
        ))}
      </div>
      {}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">{tx('Son Aktiviteler', 'Recent Activity')}</h2>
          <Link
            to="/applications"
            className="text-sm font-medium text-blue-600 hover:text-blue-700 transition-colors dark:text-indigo-300"
          >
            {tx('Tümünü Gör →', 'View all →')}
          </Link>
        </div>
        {recentActivity.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-16 h-16 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="text-3xl"><Icon name="note" /></span>
            </div>
            <p className="text-gray-600 dark:text-gray-400 mb-4">{tx('Henüz başvuru yok', 'No applications yet')}</p>
            <Link to="/applications/new" className="btn-primary inline-flex items-center space-x-2">
              <span><Icon name="plus" /></span>
              <span>{tx('İlk Başvurunuzu Ekleyin', 'Add your first application')}</span>
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {recentActivity.map((app) => (
              <Link
                key={app.id}
                to={`/applications/${app.id}`}
                className="block p-4 rounded-lg border border-gray-200 dark:border-gray-700 hover:border-blue-300 dark:hover:border-blue-600 hover:bg-blue-50/50 dark:hover:bg-blue-900/20 transition-all duration-200"
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3">
                      <h3 className="min-w-0 [overflow-wrap:anywhere] font-semibold text-gray-900 dark:text-white">{app.companyName}</h3>
                      <span className={`badge ${getStatusBadge(app.status)}`}>
                        {getStatusLabel(app.status)}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{app.position}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">
                      {new Date(app.applicationDate).toLocaleDateString(locale)}
                    </p>
                  </div>
                  <div className="text-gray-400 dark:text-gray-600">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
      {}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Link
          to="/cv-analysis"
          className="card p-6 hover:scale-105 transition-transform duration-200 group"
        >
          <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
            <span className="text-2xl"><Icon name="bot" /></span>
          </div>
          <h3 className="font-bold text-gray-900 dark:text-white mb-2">{tx('AI CV Analizi', 'AI CV Analysis')}</h3>
          <p className="text-sm text-gray-600 dark:text-gray-400">{tx("CV'nizi yapay zeka ile analiz edin", 'Analyze your CV with AI')}</p>
        </Link>
        <Link
          to="/cover-letter-generator"
          className="card p-6 hover:scale-105 transition-transform duration-200 group"
        >
          <div className="w-12 h-12 bg-gradient-to-br from-pink-500 to-pink-600 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
            <span className="text-2xl"><Icon name="pen" /></span>
          </div>
          <h3 className="font-bold text-gray-900 dark:text-white mb-2">{tx('Ön Yazı Oluştur', 'Create Cover Letter')}</h3>
          <p className="text-sm text-gray-600 dark:text-gray-400">{tx('AI ile özel ön yazı hazırlayın', 'Write a tailored cover letter with AI')}</p>
        </Link>
        <Link
          to="/cv"
          className="card p-6 hover:scale-105 transition-transform duration-200 group"
        >
          <div className="w-12 h-12 bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
            <span className="text-2xl"><Icon name="doc" /></span>
          </div>
          <h3 className="font-bold text-gray-900 dark:text-white mb-2">{tx('CV Yönetimi', 'Manage CVs')}</h3>
          <p className="text-sm text-gray-600 dark:text-gray-400">{tx("CV'lerinizi yükleyin ve yönetin", 'Upload and organize your CVs')}</p>
        </Link>
      </div>
      {}
      {upcomingReminders.length > 0 && (
        <div className="card p-6">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-orange-100 dark:bg-orange-900/30 rounded-lg flex items-center justify-center">
                <span className="text-2xl"><Icon name="bell" /></span>
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">{tx('Yaklaşan Hatırlatmalar', 'Upcoming Reminders')}</h2>
                <p className="text-sm text-gray-600 dark:text-gray-400">{tx('Önümüzdeki 7 gün', 'Next 7 days')}</p>
              </div>
            </div>
            <span className="badge bg-orange-100 text-orange-700">
              {upcomingReminders.length} {tx('hatırlatma', 'reminders')}
            </span>
          </div>
          <div className="space-y-3">
            {upcomingReminders.map((app) => {
              const reminderDate = new Date(app.reminderDate!);
              const today = new Date();
              const daysUntil = Math.ceil((reminderDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
              const isToday = daysUntil === 0;
              const isTomorrow = daysUntil === 1;
              return (
                <Link
                  key={app.id}
                  to={`/applications/${app.id}`}
                  className="block p-4 rounded-lg border-2 border-orange-200 dark:border-orange-800 bg-orange-50 dark:bg-orange-900/20 hover:border-orange-300 dark:hover:border-orange-700 hover:bg-orange-100 dark:hover:bg-orange-900/30 transition-all duration-200"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3">
                        <h3 className="min-w-0 [overflow-wrap:anywhere] font-semibold text-gray-900 dark:text-white">{app.companyName}</h3>
                        <span className={`badge ${getStatusBadge(app.status)}`}>
                          {getStatusLabel(app.status)}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{app.position}</p>
                      <div className="flex items-center space-x-2 mt-2">
                        <span className="text-xs text-orange-700 dark:text-orange-400 font-medium">
                          {isToday ? tx('Bugün!', 'Today!') : isTomorrow ? tx('Yarın', 'Tomorrow') : tx(`${daysUntil} gün sonra`, `In ${daysUntil} days`)}
                        </span>
                        <span className="text-xs text-gray-500 dark:text-gray-500">
                          ({reminderDate.toLocaleDateString(locale)})
                        </span>
                      </div>
                    </div>
                    <div className="text-gray-400 dark:text-gray-600">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}
      {}
      {modalOpen && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={closeModal}>
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl max-w-2xl w-full max-h-[80vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            {}
            <div className="flex items-center justify-between p-6 border-b dark:border-gray-700">
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                {tx(`${getStatusLabel(modalStatus)} Başvurular`, `${getStatusLabel(modalStatus)} applications`)}
              </h2>
              <button
                onClick={closeModal}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            {}
            <div className="flex-1 overflow-y-auto p-6">
              {modalLoading ? (
                <div className="flex items-center justify-center h-32">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
                </div>
              ) : modalApplications.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-gray-600 dark:text-gray-400">{tx('Bu durumda başvuru bulunamadı', 'No applications with this status')}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {modalApplications.map((app) => (
                    <div
                      key={app.id}
                      className="flex items-center justify-between p-4 rounded-lg border border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 transition-all"
                    >
                      <div className="flex-1">
                        <h3 className="min-w-0 [overflow-wrap:anywhere] font-semibold text-gray-900 dark:text-white">{app.companyName}</h3>
                        <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{app.position}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">
                          {new Date(app.applicationDate).toLocaleDateString(locale)}
                        </p>
                      </div>
                      <button
                        onClick={() => handleDelete(app.id)}
                        className="ml-4 p-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors"
                        title={tx('Sil', 'Delete')}
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {}
      <AddJobByLink />
    </div>
  );
};
