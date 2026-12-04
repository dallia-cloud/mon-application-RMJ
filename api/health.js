export default {
  fetch() {
    return new Response(JSON.stringify({ ok: true, service: 'rmj-api' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  },
};
