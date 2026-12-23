const API_URL = 'https://jobtrackr-backend-3ga4.onrender.com';
const APP_ORIGINS = ['https://jobtrackr.guidymate.com.tr', 'https://jobtrackr-jjfi.vercel.app'];
let capturedJob = null;
const captureBtn = document.getElementById('captureBtn');
const saveBtn = document.getElementById('saveBtn');
const jobInfo = document.getElementById('jobInfo');
const statusDiv = document.getElementById('status');
const tokenSetup = document.getElementById('tokenSetup');
const actionsDiv = document.getElementById('actions');

async function getTokenFromJobTrackr() {
  try {
    const tabs = await chrome.tabs.query({});
    const jobTrackrTab = tabs.find(tab =>
      tab.url && APP_ORIGINS.some(origin => tab.url.startsWith(origin + '/'))
    );
    if (jobTrackrTab) {
      const results = await chrome.scripting.executeScript({
        target: { tabId: jobTrackrTab.id },
        func: () => localStorage.getItem('token')
      });
      if (results && results[0] && results[0].result) {
        return results[0].result;
      }
    }
  } catch (e) {
    console.log('Could not get token from JobTrackr tab:', e);
  }
  return null;
}

(async () => {
  const autoToken = await getTokenFromJobTrackr();
  if (autoToken) {
    await chrome.storage.sync.set({
      authToken: autoToken
    });
    tokenSetup.classList.add('hidden');
    actionsDiv.classList.remove('hidden');
    return;
  }
  chrome.storage.sync.get(['authToken'], (result) => {
    if (!result.authToken) {
      tokenSetup.classList.remove('hidden');
      actionsDiv.classList.add('hidden');
    } else {
      tokenSetup.classList.add('hidden');
      actionsDiv.classList.remove('hidden');
    }
  });
})();

const tokenInput = document.getElementById('tokenInput');
const saveTokenBtn = document.getElementById('saveTokenBtn');
const clearTokenLink = document.getElementById('clearTokenLink');

saveTokenBtn.addEventListener('click', () => {
  const token = tokenInput.value.trim();
  if (!token) {
    showStatus('Lutfen token girin', 'error');
    return;
  }
  chrome.storage.sync.set({
    authToken: token
  }, () => {
    showStatus('Token kaydedildi!', 'success');
    tokenSetup.classList.add('hidden');
    actionsDiv.classList.remove('hidden');
    tokenInput.value = '';
  });
});

clearTokenLink.addEventListener('click', (e) => {
  e.preventDefault();
  if (confirm('Tokeni silmek istediginizden emin misiniz?')) {
    chrome.storage.sync.remove(['authToken'], () => {
      showStatus('Token silindi', 'info');
      tokenSetup.classList.remove('hidden');
      actionsDiv.classList.add('hidden');
    });
  }
});

function showStatus(message, type = 'info') {
  statusDiv.textContent = message;
  statusDiv.className = `status ${type}`;
  statusDiv.classList.remove('hidden');
  if (type === 'success' || type === 'error') {
    setTimeout(() => {
      statusDiv.classList.add('hidden');
    }, 3000);
  }
}

function updateJobInfo(job) {
  document.getElementById('companyName').value = job.companyName || '';
  document.getElementById('position').value = job.position || '';
  document.getElementById('location').value = job.location || '';
  document.getElementById('description').value = job.description || '';
  document.getElementById('source').textContent = job.source || '-';
  jobInfo.classList.remove('hidden');
  saveBtn.classList.remove('hidden');
}

// Runs inside the job page, so it must be self-contained.
async function extractJob() {
  const host = window.location.hostname;
  const text = (selector) => document.querySelector(selector)?.textContent?.trim() || '';
  const first = (...selectors) => selectors.map(text).find(Boolean) || '';
  const clean = (value) => String(value || '').split('\n')[0].split('·')[0].trim().slice(0, 200);

  // Most job sites describe the posting as schema.org JSON-LD.
  let posting;
  for (const el of document.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const data = JSON.parse(el.textContent);
      posting = [].concat(data, data?.['@graph'] || []).find((item) => item?.['@type'] === 'JobPosting');
      if (posting) break;
    } catch (e) { /* ignore invalid blocks */ }
  }
  const place = [].concat(posting?.jobLocation || [])[0]?.address;

  let source = host.replace(/^www\./, '');
  let companyName = '';
  let position = '';
  let location = '';
  let workplace = '';
  let description = '';
  // Keeps line breaks when the text comes from parsed HTML.
  const blockText = (el) => {
    if (!el) return '';
    const copy = el.cloneNode(true);
    copy.querySelectorAll('br').forEach((n) => n.replaceWith('\n'));
    copy.querySelectorAll('p, li, ul, ol, div, h2, h3').forEach((n) => n.append('\n'));
    return copy.textContent;
  };
  if (host.endsWith('linkedin.com')) {
    source = 'LinkedIn';
    companyName = first('.job-details-jobs-unified-top-card__company-name', '.jobs-unified-top-card__company-name', '.topcard__org-name-link');
    position = first('.job-details-jobs-unified-top-card__job-title', '.jobs-unified-top-card__job-title', '.top-card-layout__title');
    location = first('.job-details-jobs-unified-top-card__primary-description-container', '.job-details-jobs-unified-top-card__primary-description', '.topcard__flavor--bullet');
    // Signed-in job pages are titled "Position | Company | LinkedIn".
    const parts = document.title.replace(/^\(\d+\)\s*/, '').split(' | ');
    if (window.location.pathname.startsWith('/jobs/view') && parts.length >= 3) {
      position = position || parts[0];
      companyName = companyName || parts[1];
    }
    // LinkedIn's newer search pages use generated class names, so fall back to
    // the public posting for the job id in the address bar.
    const id = new URLSearchParams(window.location.search).get('currentJobId')
      || window.location.pathname.match(/\/jobs\/view\/(?:[^/]*-)?(\d+)/)?.[1];
    // The open posting links to itself; the company link sits next to it.
    const titleLink = id && [...document.querySelectorAll('a[href*="/jobs/view/' + id + '"]')]
      .find((link) => link.textContent.trim());
    if (titleLink) {
      position = position || titleLink.textContent.trim();
      for (let box = titleLink.parentElement; box && !companyName; box = box.parentElement) {
        companyName = [...box.querySelectorAll('a[href*="/company/"]')]
          .map((link) => link.textContent.trim()).find(Boolean) || '';
      }
    }
    // Workplace type is shown as a chip under the title.
    const types = /^(Uzaktan|Hibrit|İş yerinde|Remote|Hybrid|On-site)$/i;
    const chips = [...document.querySelectorAll('a, button, li, span')]
      .filter((el) => types.test(el.textContent.trim()));
    const chip = chips.find((el) => id && el.closest('a')?.href.includes(id)) || chips[0];
    workplace = chip ? chip.textContent.trim() : '';

    // "Türkiye · 1 hafta önce · ..." is the line that carries the location.
    const meta = (document.body.innerText || '').split('\n')
      .find((line) => /·.*(önce|ago)/i.test(line) && !/^\s*·/.test(line));
    if (meta) location = meta.split('·')[0].trim() || location;

    // The full description follows the "About the job" heading.
    const heading = [...document.querySelectorAll('h2, h3')]
      .find((el) => /^(İş ilanı hakkında|About the job)$/i.test(el.textContent.trim()));
    for (let box = heading?.parentElement; box; box = box.parentElement) {
      const body = (box.innerText || '').replace(heading.textContent.trim(), '').trim();
      if (body.length > 100) {
        description = body;
        break;
      }
    }

    if (id && (!companyName || !position || !location || !description)) {
      try {
        const response = await fetch('/jobs-guest/jobs/api/jobPosting/' + encodeURIComponent(id));
        if (response.ok) {
          const page = new DOMParser().parseFromString(await response.text(), 'text/html');
          const read = (selector) => page.querySelector(selector)?.textContent?.trim() || '';
          companyName = companyName || read('.topcard__org-name-link') || read('.topcard__flavor');
          position = position || read('.top-card-layout__title');
          location = location || read('.topcard__flavor--bullet');
          description = description || blockText(page.querySelector('.show-more-less-html__markup'));
        }
      } catch (e) { /* the fields can still be typed by hand */ }
    }
  } else if (host.endsWith('kariyer.net')) {
    source = 'Kariyer.net';
    companyName = first('[data-test="company-name"]', '.company-name', '.job-company');
    position = first('[data-test="job-title"]', '.job-title', 'h1');
    location = first('[data-test="location"]', '.company-location', '.location');
  } else if (host.endsWith('indeed.com')) {
    source = 'Indeed';
    companyName = first('[data-testid="inlineHeader-companyName"]', '[data-company-name="true"]');
    position = first('[data-testid="jobsearch-JobInfoHeader-title"]', '.jobsearch-JobInfoHeader-title', 'h1');
    location = first('[data-testid="inlineHeader-companyLocation"]');
  } else if (host.endsWith('secretcv.com')) {
    source = 'Secretcv';
    companyName = first('.company-name');
    position = first('h1', '.job-title');
    location = first('.job-location');
  }

  if (!description && posting?.description) {
    const html = new DOMParser().parseFromString(posting.description, 'text/html');
    description = blockText(html.body);
  }
  if (!description) {
    description = blockText(document.querySelector('.job-description, #jobDescriptionText, .job-detail-content, [data-test="job-description"]'));
  }
  description = description
    .replace(/(…|\.\.\.)\s*(daha fazla|see more|more)\s*$/i, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 15000);

  let fullLocation = clean(location || place?.addressLocality || place?.addressRegion);
  if (workplace && !fullLocation.toLowerCase().includes(workplace.toLowerCase())) {
    fullLocation = fullLocation ? fullLocation + ' (' + workplace + ')' : workplace;
  }

  return {
    description,
    companyName: clean(companyName || posting?.hiringOrganization?.name),
    position: clean(position || posting?.title),
    location: fullLocation,
    source
  };
}

captureBtn.addEventListener('click', async () => {
  captureBtn.disabled = true;
  captureBtn.textContent = 'Yakalanıyor...';
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  let job = { companyName: '', position: '', location: '', description: '', source: '' };
  try {
    const results = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: extractJob });
    job = results[0].result || job;
  } catch (error) {
    console.error('Capture error:', error);
  }
  // Keep a short link to the posting instead of the long search address.
  const jobId = tab.url.includes('linkedin.com') && tab.url.match(/currentJobId=(\d+)/)?.[1];
  capturedJob = { ...job, jobUrl: jobId ? 'https://www.linkedin.com/jobs/view/' + jobId + '/' : tab.url };
  updateJobInfo(capturedJob);
  if (job.companyName && job.position) {
    showStatus('İlan yakalandı, kontrol edip kaydedin.', 'success');
  } else {
    showStatus('Bazı bilgiler okunamadı, elle yazıp kaydedin.', 'info');
  }
  captureBtn.disabled = false;
  captureBtn.textContent = '🎯 İlanı Yakala';
});

saveBtn.addEventListener('click', async () => {
  try {
    const companyName = document.getElementById('companyName').value.trim();
    const position = document.getElementById('position').value.trim();
    if (!companyName || !position) {
      showStatus('Şirket ve pozisyon boş olamaz.', 'error');
      return;
    }
    saveBtn.disabled = true;
    saveBtn.textContent = 'Kaydediliyor...';
    showStatus("JobTrackr'a kaydediliyor...", 'info');

    let authToken = await getTokenFromJobTrackr();
    if (!authToken) {
      const settings = await chrome.storage.sync.get(['authToken']);
      authToken = settings.authToken;
    } else {
      await chrome.storage.sync.set({ authToken });
    }

    if (!authToken) {
      throw new Error("Token bulunamadi! Lutfen JobTrackr'da giris yapin.");
    }

    const response = await fetch(`${API_URL}/api/applications/quick-add`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${authToken}`
      },
      body: JSON.stringify({
        companyName,
        position,
        location: document.getElementById('location').value.trim(),
        jobUrl: capturedJob.jobUrl,
        source: capturedJob.source
      })
    });

    if (response.status === 401) {
      await chrome.storage.sync.remove(['authToken']);
      throw new Error("Oturum süresi dolmuş. JobTrackr'da tekrar giriş yapın.");
    }
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || 'Kaydetme başarısız');
    }

    // quick-add has no description field, so it is added with a second request.
    const description = document.getElementById('description').value.trim();
    if (description) {
      const created = await response.json();
      const update = await fetch(`${API_URL}/api/applications/${created.data.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authToken}`
        },
        body: JSON.stringify({ jobDescription: description })
      });
      if (!update.ok) {
        throw new Error('Başvuru kaydedildi ama iş açıklaması eklenemedi. Tekrar kaydetmeyin, siteden ekleyin.');
      }
    }

    showStatus("JobTrackr'a basariyla kaydedildi!", 'success');
    setTimeout(() => {
      capturedJob = null;
      jobInfo.classList.add('hidden');
      saveBtn.classList.add('hidden');
    }, 2000);
  } catch (error) {
    console.error('Save error:', error);
    showStatus('Hata: ' + error.message, 'error');
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = '💾 JobTrackra Kaydet';
  }
});
