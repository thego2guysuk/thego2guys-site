// TheGo2Guys website.
// Pages, styles, images and PDFs are static files in /public, served by Workers static assets.
// This Worker only adds: https/www redirects, the /insights redirect, the quote form upload
// endpoint (/api/enquiry) and the route that serves uploaded drawings back (/files/...).

const SITE = 'https://thego2guys.uk';

// Upload limits for drawings sent through the quote form
const MAX_FILES = 10;
const MAX_FILE_BYTES = 25 * 1024 * 1024;   // 25MB per file
const MAX_TOTAL_BYTES = 90 * 1024 * 1024;  // 90MB per enquiry (Cloudflare allows 100MB per request)
const ALLOWED_EXT = ['pdf', 'dwg', 'dxf', 'jpg', 'jpeg', 'png', 'zip'];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.protocol === 'http:' || url.hostname.startsWith('www.')) {
      return Response.redirect(SITE + url.pathname + url.search, 301);
    }
    const path = url.pathname;
    if (path === '/api/enquiry' && request.method === 'POST') { return handleEnquiry(request, env, url); }
    if (path.startsWith('/files/')) { return serveUpload(path, env); }
    if (path === '/insights' || path.startsWith('/insights/')) { return Response.redirect(SITE + '/resources', 301); }
    return env.ASSETS.fetch(request);
  }
};

function json(data, status) {
  return new Response(JSON.stringify(data), { status: status || 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
}

function safeFileName(name) {
  const cleaned = String(name || 'file').replace(/[^A-Za-z0-9._ -]/g, '_').replace(/\s+/g, ' ').trim();
  return (cleaned || 'file').slice(0, 120);
}

async function handleEnquiry(request, env, url) {
  if (!env.Files) { return json({ ok: false, error: 'Storage is not configured.' }, 500); }
  let form;
  try { form = await request.formData(); } catch (e) { return json({ ok: false, error: 'Could not read the form. Please try again.' }, 400); }
  if (form.get('_honey')) { return json({ ok: true, id: 'ignored', links: [] }); }
  const name = String(form.get('name') || '').trim();
  const email = String(form.get('email') || '').trim();
  const message = String(form.get('message') || '').trim();
  if (!name || !email || !message) { return json({ ok: false, error: 'Please fill in your name, email and project details.' }, 400); }

  const files = form.getAll('file').filter(function (f) { return f && typeof f === 'object' && f.size > 0; });
  if (files.length > MAX_FILES) { return json({ ok: false, error: 'Please upload no more than ' + MAX_FILES + ' files.' }, 400); }
  let total = 0;
  for (const f of files) {
    const ext = String(f.name || '').split('.').pop().toLowerCase();
    if (ALLOWED_EXT.indexOf(ext) === -1) { return json({ ok: false, error: f.name + ' is not an accepted file type (PDF, DWG, DXF, JPG, PNG or ZIP).' }, 400); }
    if (f.size > MAX_FILE_BYTES) { return json({ ok: false, error: f.name + ' is over 25MB. Please email it or send a WeTransfer link.' }, 400); }
    total += f.size;
  }
  if (total > MAX_TOTAL_BYTES) { return json({ ok: false, error: 'Total upload is over 90MB. Please email the larger files or send a WeTransfer link.' }, 400); }

  const id = crypto.randomUUID();
  const links = [];
  const used = new Set(['enquiry.json']);
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    let fname = safeFileName(f.name);
    if (used.has(fname)) { fname = (i + 1) + '-' + fname; }
    used.add(fname);
    await env.Files.put('enquiries/' + id + '/' + fname, f.stream(), { httpMetadata: { contentType: f.type || 'application/octet-stream' } });
    links.push(url.origin + '/files/' + id + '/' + encodeURIComponent(fname));
  }

  // Keep a copy of every enquiry in storage as a backup to the email
  const record = {
    received: new Date().toISOString(),
    name: name, company: String(form.get('company') || ''), email: email,
    phone: String(form.get('phone') || ''), service: String(form.get('service') || ''), referrer: String(form.get('referrer') || '').slice(0, 120), source: String(form.get('source') || '').slice(0, 40),
    message: message, files: links
  };
  await env.Files.put('enquiries/' + id + '/enquiry.json', JSON.stringify(record, null, 2), { httpMetadata: { contentType: 'application/json' } });

  return json({ ok: true, id: id, links: links });
}

async function serveUpload(path, env) {
  if (!env.Files) { return new Response('Not found', { status: 404 }); }
  const parts = path.split('/'); // ['', 'files', id, name]
  if (parts.length !== 4) { return new Response('Not found', { status: 404 }); }
  const id = parts[2];
  let name;
  try { name = decodeURIComponent(parts[3]); } catch (e) { return new Response('Not found', { status: 404 }); }
  if (!/^[0-9a-f-]{36}$/.test(id) || !name || name === 'enquiry.json' || name.indexOf('/') !== -1) { return new Response('Not found', { status: 404 }); }
  const obj = await env.Files.get('enquiries/' + id + '/' + name);
  if (!obj) { return new Response('Not found', { status: 404 }); }
  return new Response(obj.body, { headers: {
    'Content-Type': (obj.httpMetadata && obj.httpMetadata.contentType) || 'application/octet-stream',
    'Content-Disposition': 'attachment; filename="' + name.replace(/"/g, '') + '"',
    'Cache-Control': 'private, no-store',
    'X-Robots-Tag': 'noindex'
  } });
}
