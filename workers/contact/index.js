// Contact form of watercyclesystem.gr: POST /api/contact -> one email, through Cloudflare Email Service.
const HOSTS = ['watercyclesystem.gr', 'www.watercyclesystem.gr'];
const SERVICES = ['Design & Construction', 'Seasonal & Year-Round Maintenance', 'Water Analysis & Chemicals', 'Equipment Support', 'General Inquiry'];
const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const line = (v, max) => String(v ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, max);

export default {
  async fetch(request, env) {
    if (request.method !== 'POST') return json({ success: false, error: 'Method not allowed' }, 405);
    let host = '';
    try { host = new URL(request.headers.get('Origin')).hostname; } catch { /* no Origin */ }
    if (!HOSTS.includes(host)) return json({ success: false, error: 'Forbidden' }, 403);

    const { success: allowed } = await env.LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') || 'unknown' });
    if (!allowed) return json({ success: false, error: 'Too many requests' }, 429);

    const raw = await request.text();
    if (raw.length > 10000) return json({ success: false, error: 'Too large' }, 413);
    let d;
    try { d = JSON.parse(raw); } catch { d = null; }
    if (!d || typeof d !== 'object') return json({ success: false, error: 'Bad request' }, 400);
    if (d.website) return json({ success: true }); // honeypot: bots get a polite nothing

    const name = line(d.name, 80), email = line(d.email, 120), phone = line(d.phone, 40);
    const service = SERVICES.includes(d.service) ? d.service : 'General Inquiry';
    const message = String(d.message ?? '').trim().slice(0, 2000);
    if (name.length < 2 || message.length < 10 || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email)) {
      return json({ success: false, error: 'Invalid fields' }, 400);
    }

    try {
      await env.EMAIL.send({
        from: { email: env.FROM, name: 'Water Cycle System website' },
        to: env.TO,
        replyTo: email,
        subject: `Website inquiry: ${service} (${name})`,
        text: `Name: ${name}\nEmail: ${email}\nPhone: ${phone || '-'}\nService: ${service}\n\n${message}\n`
      });
      return json({ success: true });
    } catch (e) {
      console.error('send failed', e.code, e.message); // no personal data in the logs
      return json({ success: false, error: 'Could not send' }, 502);
    }
  }
};
