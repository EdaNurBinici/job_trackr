import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { applicationsApi } from '../services/api';
import type { Application, ApplicationStatus } from '../types';
import Icon from '../components/Icon';
import { useLanguage } from '../context/LanguageContext';
import { statusLabel } from '../utils/labels';
export const ApplicationList = () => {
  const { tx, locale } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const [applications, setApplications] = useState<Application[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | ''>('');
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const pageSize = 10;
  const [error, setError] = useState('');
  useEffect(() => {
    const statusFromUrl = searchParams.get('status');
    if (statusFromUrl) {
      setStatusFilter(statusFromUrl as ApplicationStatus);
      setPage(1);
    }
  }, [searchParams]);
  useEffect(() => {
    loadApplications();
  }, [search, statusFilter, page]);
  const loadApplications = async () => {
    try {
      setError('');
      const params: any = { page, pageSize };
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      const response = await applicationsApi.getAll(params);
      setApplications(response.data.data);
      const pages = (response.data as { pagination?: { totalPages: number } }).pagination?.totalPages || 1;
      setTotalPages(pages);
      // Deleting the last row of the last page would leave an empty page
      if (page > pages) setPage(pages);
    } catch (error: any) {
      console.error('Failed to load applications:', error);
      setError(error.response?.data?.message || error.message || 'Failed to load applications');
    } finally {
      setLoading(false);
    }
  };
  const handleDelete = async (id: string) => {
    if (!confirm(tx('Bu başvuruyu silmek istediğinize emin misiniz?', 'Are you sure you want to delete this application?'))) return;
    try {
      await applicationsApi.delete(id);
      loadApplications();
    } catch (error) {
      console.error('Failed to delete application:', error);
    }
  };
  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }
  if (error) {
    return (
      <div className="card p-6 bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800">
        <p className="text-red-600 dark:text-red-400">{tx('Hata', 'Error')}: {error}</p>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      {}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">{tx('Başvurularım', 'My Applications')}</h1>
          <p className="mt-1 text-gray-600 dark:text-gray-400">{tx('Tüm iş başvurularınız', 'All your job applications')}</p>
        </div>
        <Link to="/applications/new" className="btn-primary flex items-center space-x-2">
          <span><Icon name="plus" /></span>
          <span>{tx('Yeni Başvuru', 'New Application')}</span>
        </Link>
      </div>
      {}
      <div className="card p-4">
        <div className="flex flex-col md:flex-row gap-4">
          <input
            type="text"
            placeholder={tx('Şirket veya pozisyon ara...', 'Search company or position...')}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="flex-1 px-4 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
          />
          <select
            value={statusFilter}
            onChange={(e) => {
              const newStatus = e.target.value as ApplicationStatus | '';
              setStatusFilter(newStatus);
              setPage(1);
              if (newStatus) {
                setSearchParams({ status: newStatus });
              } else {
                setSearchParams({});
              }
            }}
            className="px-4 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900 dark:text-white"
          >
            <option value="">{tx('Tüm Durumlar', 'All Statuses')}</option>
            <option value="Applied">{tx('Başvuruldu', 'Applied')}</option>
            <option value="Interview">{tx('Mülakat', 'Interview')}</option>
            <option value="Offer">{tx('Teklif', 'Offer')}</option>
            <option value="Rejected">{tx('Reddedildi', 'Rejected')}</option>
          </select>
        </div>
      </div>
      {}
      {applications.length === 0 ? (
        <div className="card p-12 text-center">
          <div className="w-16 h-16 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl"><Icon name="note" /></span>
          </div>
          <p className="text-gray-600 dark:text-gray-400 mb-4">
            {statusFilter ? tx(`${statusLabel(statusFilter, tx)} durumunda başvuru bulunamadı`, `No applications with status ${statusFilter}`) : tx('Henüz başvuru yok', 'No applications yet')}
          </p>
          <Link to="/applications/new" className="btn-primary inline-flex items-center space-x-2">
            <span><Icon name="plus" /></span>
            <span>{tx('İlk Başvurunuzu Ekleyin', 'Add Your First Application')}</span>
          </Link>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700 border-b border-gray-200 dark:border-gray-600">
                <tr>
                  <th className="w-px pl-4 pr-0 py-3 text-left text-xs font-medium text-gray-400 dark:text-gray-500">#</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    {tx('Şirket', 'Company')}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    {tx('Pozisyon', 'Position')}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    {tx('Durum', 'Status')}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    {tx('Tarih', 'Date')}
                  </th>
                  <th className="w-px whitespace-nowrap px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    {tx('İşlemler', 'Actions')}
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {applications.map((app, index) => (
                  <tr key={app.id} className="hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                    <td className="w-px pl-4 pr-0 py-4 text-xs tabular-nums text-gray-400 dark:text-gray-500">
                      {(page - 1) * pageSize + index + 1}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <div className="max-w-[240px] truncate font-medium text-gray-900 dark:text-white" title={app.companyName}>{app.companyName}</div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="max-w-[360px] line-clamp-2 text-sm text-gray-900 dark:text-gray-300" title={app.position}>{app.position}</div>
                      {app.cvFileName && (
                        <div className="max-w-[360px] truncate text-xs text-gray-500 dark:text-gray-400 mt-1" title={app.cvFileName}>CV: {app.cvFileName}</div>
                      )}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span className={`badge ${
                        app.status === 'Offer' ? 'bg-green-100 text-green-700 dark:text-emerald-300 dark:bg-emerald-500/20' :
                        app.status === 'Interview' ? 'bg-yellow-100 text-yellow-700 dark:text-amber-300 dark:bg-amber-500/20' :
                        app.status === 'Rejected' ? 'bg-red-100 text-red-700 dark:text-red-300 dark:bg-red-500/20' : 
                        'bg-blue-100 text-blue-700 dark:text-indigo-300 dark:bg-indigo-500/20'
                      }`}>
                        {statusLabel(app.status, tx)}
                      </span>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                      {new Date(app.applicationDate).toLocaleDateString(locale)}
                    </td>
                    <td className="w-px px-4 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/applications/${app.id}`}
                          className="inline-flex items-center px-3 py-1.5 bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-400 rounded-lg transition-colors duration-200 text-xs font-medium"
                        >
                          <svg className="w-4 h-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                          {tx('Görüntüle', 'View')}
                        </Link>
                        <Link
                          to={`/applications/${app.id}/edit`}
                          className="inline-flex items-center px-3 py-1.5 bg-indigo-50 dark:bg-indigo-900/30 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-indigo-700 dark:text-indigo-400 rounded-lg transition-colors duration-200 text-xs font-medium"
                        >
                          <svg className="w-4 h-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                          {tx('Düzenle', 'Edit')}
                        </Link>
                        <button
                          onClick={() => handleDelete(app.id)}
                          className="inline-flex items-center px-3 py-1.5 bg-red-50 dark:bg-red-900/30 hover:bg-red-100 dark:hover:bg-red-900/50 text-red-700 dark:text-red-400 rounded-lg transition-colors duration-200 text-xs font-medium"
                        >
                          <svg className="w-4 h-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                          {tx('Sil', 'Delete')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="flex justify-center flex-wrap gap-1 px-4 py-3 border-t border-gray-200 dark:border-gray-700">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  onClick={() => setPage(n)}
                  aria-current={n === page ? 'page' : undefined}
                  className={`min-w-8 px-2 py-1 rounded-lg text-sm font-medium transition-colors ${
                    n === page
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
  );
};
