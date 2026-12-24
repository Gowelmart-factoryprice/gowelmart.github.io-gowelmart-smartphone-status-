# Builds category/index.html (the page for every new main category added on the Uncategorized page)
# from electronics/index.html. Run again after changing the Electronics page:  python3 automation/make-category-page.py
import re, os
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.dirname(here)
s = open(os.path.join(root, 'electronics', 'index.html'), encoding='utf-8').read()
def R(a, b, c=None):
    global s
    n = s.count(a)
    assert n and (c is None or n == c), (a[:70], n)
    s = s.replace(a, b)
R('<h1>GOWELMART ELECTRONICS &amp; APPLIANCES STOCK REPORT</h1>', '<h1 id="cxH1">GOWELMART STOCK REPORT</h1>', 1)
for a in ['>Reorder Electronics & Appliances</button>', '<span role="button" tabindex="0" title="Open the Reorder list">Reorder Electronics & Appliances</span>', '>Unique Electronics & Appliances</button>', '>All Electronics & Appliances</button>',
          '<span>Unique Electronics & Appliances (no colours)</span>', 'for every Electronics & Appliances model.', '<span>All Electronics & Appliances (colour']:
    R(a, a.replace('Electronics & Appliances', '<span class="cxn">items</span>'), 1)
R("var CAT = { types:true, groups:true, mat:'', mob:'', dir:'../', hist:'history-ea.json', items:'item-list-ea.csv', tags:false };",
  """// ---- new main category added on the Uncategorized page: category/?c=c1 ----
var CXC = ((location.search.match(/[?&]c=(c\\d+)/i) || [])[1] || '').toLowerCase(), CXM = CXC.toUpperCase(), CXE = (window.GWC ? GWC.mains() : []).filter(function(m){ return m.f === CXC; })[0] || null;
var CXNAME = CXE ? CXE.n : 'Category', CXF = CXNAME.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'Category';
document.title = 'GoWelMart ' + CXNAME + ' stock';
document.addEventListener('DOMContentLoaded', function(){ var h = document.getElementById('cxH1'); if (h) h.textContent = 'GOWELMART ' + CXNAME.toUpperCase() + ' STOCK REPORT';
  [].forEach.call(document.querySelectorAll('.cxn'), function(x){ x.textContent = CXNAME; });
  if (!CXE){ var m = document.querySelector('main') || document.body, d = document.createElement('div'); d.style.cssText = 'margin:16px;padding:14px;border-radius:10px;background:rgba(245,158,11,.15);border:1px solid rgba(245,158,11,.5)'; d.innerHTML = 'This category is not on the site (it may have been taken off on the Uncategorized page, or the change shows after the next sync).'; m.insertBefore(d, m.firstChild); } });
var CAT = { types:true, groups:true, mat:'', mob:'', dir:'../', hist:'history-' + CXC + '.json', items:'item-list-' + CXC + '.csv', tags:false };""", 1)
# groups: the mini categories picked on the website, else the GoAct TYPE OF MOBILE name
a = s[s.index('var GRP_NAMES = {'):]; a = a[:a.index('\n') + 1]
b = s[s.index("var GMAIN = 'EA';"):]; b = b[:b.index('\n') + 1]
s = s.replace(a + b, """var GRP_NAMES = {}, GRP_KEYS = [], GMAIN = CXM;
function cxTitle(t){ return String(t||'').toLowerCase().replace(/(^|[\\s\\-\\/])([a-z])/g, function(x, p, c){ return p + c.toUpperCase(); }); }
function cxGrpName(mob){ var w = window.GWC && GWC.grp(GMAIN, mob); return w || cxTitle(String(mob||'').replace(/^[A-Z]-/i, '')) || 'Other'; }
(function(){ var t = (window.GWC && GWC.map.t) || {}, seen = {}; Object.keys(t).sort().forEach(function(k){ var e = t[k]; if (e.m !== GMAIN) return; var n = e.g || cxGrpName(e.mob); if (seen[n]) return; seen[n] = 1; GRP_NAMES['G' + GRP_KEYS.length] = n; GRP_KEYS.push('G' + GRP_KEYS.length); }); })();
""", 1)
o = s[s.index('function grpOf(mob){'):]; o = o[:o.index('\n') + 1]
s = s.replace(o, "function grpOf(mob){ if (String(mob||'').toUpperCase().indexOf('EOL')>=0) return ''; var n = cxGrpName(mob); for (var gk in GRP_NAMES) if (GRP_NAMES[gk]===n) return gk; return ''; }\n", 1)
R("var RDX = { cat:'EA',", "var RDX = { cat:CXM,", 1)
R("GoWelMart_Electronics_", "GoWelMart_'+CXF+'_")
s = s.replace("var PANEL_CSV_PREFIX = 'GoWelMart_'+CXF+'_';", "var PANEL_CSV_PREFIX = 'GoWelMart_'+CXF+'_';")
# this page lives in category/: the data and the other pages are one folder up
s = s.replace('fpstock|electronics|', 'fpstock|electronics|category|')
s = s.replace('fpstock|electronics)', 'fpstock|electronics|category)')
R("location.replace(location.pathname+'?v='+encodeURIComponent(m[1]));", "location.replace(location.pathname+'?c='+CXC+'&v='+encodeURIComponent(m[1]));", 1)
R("location.pathname+'?manual=1&v='+encodeURIComponent(PAGE_VER)", "location.pathname+'?c='+CXC+'&manual=1&v='+encodeURIComponent(PAGE_VER)", 1)
open(os.path.join(root, 'category', 'index.html'), 'w', encoding='utf-8').write(s)
print('category/index.html written')
