// Loaded before the page is drawn, so the questions appear already folded. If the page's main script never arrives,
// every question opens again and stays readable.
document.documentElement.classList.add('g-live');
addEventListener('load', () => { if (!document.documentElement.dataset.light) document.documentElement.classList.remove('g-live'); });
