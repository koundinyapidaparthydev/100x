if (window.location.pathname.replace(/\/$/, '') === '/demo') {
  import('./main.tsx').catch(() => {
    document.getElementById('root').textContent = 'Could not load the public issue queue. Refresh and try again.'
  })
} else {
  import('./workspace.js')
    .then(({ start }) => start())
    .then(() => import('../src/main.tsx'))
    .catch(() => {
      document.getElementById('root').textContent = 'Could not load the sample workspace. Enable browser storage and refresh.'
    })
}
