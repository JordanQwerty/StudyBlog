// Client-side JavaScript for StudyBlog
// Feature: a lecturer can share a link with a highlight message after the #, e.g.
//   http://localhost:3000/#Exam%20revision%20post%20is%20up
// and it is shown at the top of the home page.

document.addEventListener('DOMContentLoaded', () => {
  const highlight = document.getElementById('highlight');
  if (!highlight || !location.hash) return;

  // Text after the # in the URL. This never gets sent to the server.
  const message = decodeURIComponent(location.hash.slice(1));

  // insecure: DOM-based XSS - innerHTML treats the URL text as HTML, so markup in it runs.
  highlight.innerHTML = '<p><strong>Highlight:</strong> ' + message + '</p>';
});
