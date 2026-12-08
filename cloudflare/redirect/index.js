// poisedmovements.com (and www) → poisedjakarta.com, permanently (301), keeping the path and query:
// poisedmovements.com/contact?x=1 → https://poisedjakarta.com/contact?x=1
export default {
  fetch(request) {
    const url = new URL(request.url);
    return Response.redirect(`https://poisedjakarta.com${url.pathname}${url.search}`, 301);
  },
};
