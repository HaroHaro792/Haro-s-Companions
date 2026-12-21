const DEFAULTS = { opacity: 100, border: false, bw: 4, c1: '#ff8fc7', c2: '#8fd3ff', bstyle: 'solid', bo: 100,
  shape: 'rect', banim: 'none', motion: 'none', trigger: 'periodic', interval: 8 };
const fileUrl = p => 'file:///' + p.replace(/\\/g, '/').replace(/^\//, '').split('/').map(encodeURIComponent).join('/').replace('%3A', ':');
