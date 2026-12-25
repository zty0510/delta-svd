'use strict';

const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];

function mark(group, value) {
  for (const button of all('[data-' + group + ']')) {
    button.setAttribute('aria-pressed', String(button.dataset[group] === value));
  }
}

function onSelect(group, change) {
  for (const button of all('[data-' + group + ']')) {
    button.addEventListener('click', () => {
      mark(group, button.dataset[group]);
      change(button.dataset[group]);
    });
  }
}

function menu(open) {
  $('#nav').classList.toggle('open', open);
  $('.menu').setAttribute('aria-expanded', String(open));
}
$('.menu').addEventListener('click', () => menu(!$('#nav').classList.contains('open')));
document.addEventListener('click', event => {
  if (!event.target.closest('.menu')) menu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && $('#nav').classList.contains('open')) {
    menu(false);
    $('.menu').focus();
  }
});

// Read the rendered benchmark table so the interactive page also works offline.
function readRow(row) {
  const [mib, dino, paired, clip] = [...row.cells].slice(1)
    .map(cell => Number(cell.textContent.replace(',', '')));
  return {row, tau: row.dataset.threshold, mib, dino, paired, clip};
}
const thresholds = all('[data-threshold]').map(readRow).reverse();
const full = readRow($('#reference'));
const dense = readRow($('#int4'));
let subject = 'dog';
let selected = thresholds.find(point => point.tau === $('#setting').value);
let metric = 'dino';

function compare() {
  const name = subject[0].toUpperCase() + subject.slice(1);
  $('#full').src = 'assets/' + subject + '-full.webp';
  $('#full').alt = name + ' generated with the full checkpoint';
  $('#adapted').src = 'assets/' + subject + '-t' + selected.tau.replace('.', '') + '.webp';
  $('#adapted').alt = name + ' generated with Delta-SVD at τ = ' + selected.tau;
  $('#adapter-size').textContent = selected.mib + ' MiB';
}
function reveal() {
  const value = Number($('#reveal').value);
  $('.compare').style.setProperty('--split', value + '%');
  $('#reveal').setAttribute('aria-valuetext', value + '% full model, ' + (100 - value) + '% Delta-SVD');
  $('.labels span:first-child').style.opacity = value < 36 ? 0 : 1;
  $('.labels span:last-child').style.opacity = value > 64 ? 0 : 1;
}
$('#reveal').addEventListener('input', reveal);
reveal();
onSelect('subject', value => { subject = value; compare(); });

const metrics = {
  dino: {title:'Subject fidelity', ticks:[0.55,0.60,0.65,0.70], step:0.05,
    note:'Similarity to the original subject photographs. Higher scores indicate a closer match.'},
  paired: {title:'Output similarity', ticks:[0.65,0.70,0.75,0.80,0.85], step:0.05,
    note:'Similarity to the uncompressed output for the same prompt and seed. Higher is closer.'},
  clip: {title:'Prompt alignment', ticks:[0.216,0.220,0.224,0.228,0.232], step:0.004,
    note:'Similarity to the text prompt. Smaller updates can leave more room for the prompt to guide the image.'}
};

const chart = $('#chart');
function draw(tag, attributes, text) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value);
  if (text !== undefined) el.textContent = text;
  chart.append(el);
  return el;
}
function plot() {
  const {ticks, step, title, note} = metrics[metric];
  const w = chart.clientWidth, h = chart.clientHeight;
  if (!w || !h) return;
  const left = 43, right = w - 13, bottom = h - 54;
  const min = ticks[0] - 0.3 * step, max = ticks.at(-1) + 0.48 * step;
  const x = size => left + Math.log10(size / 4) / Math.log10(1000 / 4) * (right - left);
  const y = value => bottom - (value - min) / (max - min) * (bottom - 12);
  chart.replaceChildren();
  chart.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
  for (const tick of ticks) {
    draw('line', {x1:left, x2:right, y1:y(tick), y2:y(tick), stroke:'#dce6e0'});
    draw('text', {x:left - 8, y:y(tick) + 4, 'text-anchor':'end'}, tick.toFixed(metric === 'clip' ? 3 : 2));
  }
  for (const size of (w < 410 ? [5, 20, 100, 500] : [5, 10, 25, 50, 100, 250, 500])) {
    draw('text', {x:x(size), y:bottom + 19, 'text-anchor':'middle'}, size);
  }
  draw('text', {x:w/2, y:h - 6, 'text-anchor':'middle'}, 'Stored size (MiB, log scale)');
  $('#full-key').hidden = metric === 'paired';
  if (metric !== 'paired') {
    draw('line', {x1:left, x2:right, y1:y(full[metric]), y2:y(full[metric]), stroke:'#637770', 'stroke-dasharray':'5 5'});
  }
  const path = thresholds.map(point => x(point.mib) + ',' + y(point[metric])).join(' ');
  draw('polyline', {points:path, fill:'none', stroke:'#086349', 'stroke-width':2.5});
  const dx = x(dense.mib), dy = y(dense[metric]);
  draw('rect', {x:dx-5, y:dy-5, width:10, height:10, fill:'#ab571e', transform:'rotate(45 '+dx+' '+dy+')'});
  for (const point of thresholds) {
    const cx = x(point.mib), cy = y(point[metric]);
    if (selected === point) {
      draw('circle', {cx, cy, r:13, fill:'#1dab7540'});
      draw('text', {x:cx + (cx > w/2 ? -12 : 12), y:cy + (cy < 54 ? 26 : -17),
        'font-weight':600, 'text-anchor':cx > w/2 ? 'end' : 'start', fill:'#07523d'}, point.mib + ' MiB');
    }
    draw('circle', {cx, cy, r:selected === point ? 7 : 5, fill:'#086349', stroke:'white','stroke-width':1.5});
    const target = draw('circle', {cx, cy, r:16, fill:'transparent', cursor:'pointer'});
    target.addEventListener('click', () => choose(point.tau));
    const hint = document.createElementNS(chart.namespaceURI, 'title');
    hint.textContent = 'τ = ' + point.tau + ' · ' + point.mib + ' MiB · ' + point[metric].toFixed(3);
    target.append(hint);
  }
  $('#metric-title').textContent = title;
  $('#point-size').textContent = selected.mib + ' MiB';
  $('#point-score').textContent = selected[metric].toFixed(3) + ' ' + $('[data-metric][aria-pressed=true]').textContent;
  $('#metric-note').textContent = note;
}

function choose(tau) {
  selected = thresholds.find(point => point.tau === tau);
  for (const point of thresholds) point.row.classList.toggle('active', point === selected);
  mark('tau', tau);
  $('#setting').value = tau;
  compare();
  plot();
}
onSelect('tau', choose);
onSelect('metric', value => { metric = value; plot(); });
$('#setting').addEventListener('change', event => choose(event.target.value));
choose(selected.tau);
new ResizeObserver(plot).observe(chart);

function updateStrip(selector, prefix, label, suffixes) {
  all(selector + ' img').forEach((img, index) => {
    img.src = 'assets/' + prefix + '-' + suffixes[index] + '.webp';
    img.alt = label + ', ' + img.nextElementSibling.textContent;
  });
}
onSelect('example', value => {
  updateStrip('#concept', 'fig5-' + value, value, ['full','t05','r16','r4']);
});
const backbones = {
  sd: ['dog', 'Full fine-tuning · 30 subjects', 'At τ = 0.5, a 708.3 MiB adapter reaches 0.706 reference DINO against 0.707 for the full model.'],
  sd35: ['fig5-sd35', 'Full fine-tuning · 12 subjects', 'At τ = 0.5, a 531.4 MB adapter reaches 0.742 reference DINO against 0.743 for the full model.'],
  sdxl: ['fig5-sdxl', 'Merged LoRA · 30 subjects', 'At τ = 0.5, a 22.4 MB adapter reaches 0.860 paired DINO against the merged model’s outputs.'],
  flux: ['fig5-flux', 'Merged LoRA · 6 subjects', 'At τ = 0.5, a 440.9 MB adapter reaches 0.856 paired DINO. At τ = 0.1, the dog changes pose.']
};
function showModel() {
  const select = $('#backbone');
  const label = select.selectedOptions[0].textContent;
  const [prefix, setup, result] = backbones[select.value];
  updateStrip('.models', prefix, label, ['full','t05','t01']);
  $('.model-info h4').textContent = label;
  $('.model-info p:first-of-type').textContent = setup;
  $('.model-info p:last-child').textContent = result;
}
$('#backbone').addEventListener('change', showModel);
if ($('#backbone').value !== 'sd35') showModel();

function formatSize(mib) {
  return mib >= 1024 ** 2 ? (mib / 1024 ** 2).toFixed(2) + ' TiB' : (mib / 1024).toFixed(1) + ' GiB';
}
function calculate() {
  const count = Number($('#count').value);
  const knee = thresholds.find(point => point.tau === '0.2');
  $('output').value = count.toLocaleString('en-US');
  $('#total-full').textContent = formatSize(count * full.mib);
  $('#total-adapted').textContent = formatSize(full.mib + count * knee.mib);
}
$('#count').addEventListener('input', calculate);
calculate();

$('#copy').addEventListener('click', async event => {
  const button = event.currentTarget;
  try {
    await navigator.clipboard.writeText($('#bib').textContent);
    button.textContent = 'Copied ✓';
  } catch {
    const range = document.createRange();
    range.selectNodeContents($('#bib'));
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(range);
    button.textContent = 'Selected — copy manually';
  }
  setTimeout(() => { button.textContent = 'Copy BibTeX'; }, 2600);
});
