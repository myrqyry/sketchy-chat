// A serverless deployment cannot host the persistent local relay.
export default {
  fetch(request: Request): Response {
    if (request.method !== 'GET') return new Response(null,{status:405});
    return Response.json({available:false,protocol:1,platforms:[]},{headers:{'Cache-Control':'no-store'}});
  },
};
