'use strict';

// Las variantes de administración comparten producto. En el CSV el prefijo identifica el modelo.
function modelKey(p) {
  return p.productoId != null ? 'admin-' + p.productoId : p.sku.match(/^PRD-\d+/)?.[0] || p.sku;
}

function variants(p) {
  return inventory.filter(v => modelKey(v) === modelKey(p) && v.moneda === p.moneda);
}

function measures(p) {
  return ['pecho', 'hombros', 'cintura', 'cadera', 'ancho', 'largo', 'entrepierna', 'fondo']
    .filter(key => p[key] != null).map(key => key + ' ' + p[key] + ' cm').join(' · ') || 'Medidas no registradas';
}

function variantList(p) {
  const list = node('div', '', 'variant-list');
  list.append(node('strong', 'Colores, tallas y medidas'));
  for (const v of variants(p)) {
    const row = button([v.color, v.talla, money(v.precio, v.moneda), stockText(v)].join(' · '),
      'secondary', () => detail(v));
    row.setAttribute('aria-pressed', v.id === p.id);
    list.append(row, node('small', measures(v)));
  }
  return list;
}

(() => {
  const roles = ['Camisa', 'Pantalón', 'Accesorio'];
  const terms = [/camisa|blusa|superior/, /pantalon|jean|vaquero|inferior/, /accesorio|bols[ao]|mochila|cinturon|rinonera/];
  const currency = get('guide-currency');
  const section = get('guide-section');
  const budget = get('guide-budget');
  const input = get('guide-text');
  const log = get('conversation');
  const total = items => Math.round(items.reduce((s, p) => s + Number(p.precio), 0) * 100) / 100;
  const unique = values => [...new Set(values)];
  const find = id => inventory.find(p => p.id === id);
  const key = () => 'zarastyle.guide.v1.' + (account?.email || 'guest');
  const defaults = () => ({ messages: [], looks: [], active: -1, avoid: [[], [], []], style: '', focus: 0 });
  let state = defaults();
  let checking = false;
  let chatBusy = false;

  function role(p) {
    return p.aptaGuia ? ['Superior', 'Inferior', 'Accesorio'].indexOf(p.tipo) : -1;
  }

  function save() {
    state.settings = [section.value, currency.value, budget.value];
    try { sessionStorage.setItem(key(), JSON.stringify(state)); } catch { /* La conversación sigue en memoria. */ }
  }

  function append(text, user = false) {
    const bubble = node('p', text, user ? 'from-user' : 'from-guide');
    log.append(bubble);
    log.scrollTop = log.scrollHeight;
  }

  function say(text, user = false) {
    state.messages.push([text, user]);
    append(text, user);
    save();
  }

  function settings(values) {
    [section.value, currency.value, budget.value] = values;
  }

  function restore() {
    state = defaults();
    try { state = JSON.parse(sessionStorage.getItem(key())) || state; } catch { /* Inicio sin historial. */ }
    settings(state.settings || [get('section').value || 'Mujer', get('currency').value, get('budget').value]);
    log.replaceChildren();
    input.value = '';
    append('Soy tu asistente ZaraStyle. Pregúntame sobre moda, tallas, colores, prendas del catálogo o cómo completar tu look.');
    state.messages.forEach(([text, user]) => append(text, user));
    render();
  }

  function selected() {
    const look = state.looks[state.active];
    if (!look) return [];
    const items = look.ids.map(find);
    return items.every((p, i) => p && role(p) === i) ? items : [];
  }

  function propose(items, message) {
    const ids = items.map(p => p.id);
    state.looks.push({ ids, settings: [section.value, currency.value, budget.value] });
    state.active = state.looks.length - 1;
    say(message + ' ' + items.map((p,i) => roles[i] + ' · ' + p.color).join(' / ') + ' — ' + money(total(items), currency.value));
    render();
  }

  function colorWord(value) {
    return normalize(value).replace(/\b(blanc|negr|roj|amarill|morad|gris|rosad|dorad|platead)(a|o)s?\b/g, '$1o')
      .replace(/\bazules\b/g, 'azul');
  }

  function styleScore(p) {
    const text = normalize(p.nombre + ' ' + p.material);
    const formal = /vestir|satin|lino|popelina|pinzas|estructurado|mini|oxford|cuero/;
    const casual = /vaquer|algodon|lona|mochila|cargo|denim/;
    const match = state.style === 'formal' ? formal : casual;
    return state.style && match.test(text) ? 5 : 0;
  }

  function palette(items) {
    const colors = unique(items.map(p => colorWord(p.color)));
    const accents = colors.filter(c => !/negro|blanco|gris|arena|marfil|crema|crudo|beige|chocolate|azul marino/.test(c));
    return accents.length > 1 ? -8 : 2;
  }

  function choose(text, seed = [], registrar = true) {
    if (checking || !get('guide-form').reportValidity()) return;
    if (registrar) say(text, true);
    const q = colorWord(text);
    const before = selected();
    if (/vestido|falda|short/.test(q) && !/sin |no /.test(q)) {
      return say('En esta guía combinamos camisa, pantalón y accesorio. Puedes ver los vestidos en el catálogo.');
    }
    if (/anterior|volver atras/.test(q)) return previous(Math.max(0, state.active - 1));
    if (/hombre|mujer/.test(q)) section.value = q.includes('hombre') ? 'Hombre' : 'Mujer';
    const limit = q.match(/(?:hasta|maximo|menos de|presupuesto(?: de)?)\s*[$€]?\s*([\d.,]+)/);
    if (limit) {
      const amount = Number(limit[1].replace(/[.,](?=\d{3}\b)/g, '').replace(',', '.'));
      if (amount > 0) budget.value = amount;
      if (!budget.reportValidity()) return;
    }
    if (/formal|cena|oficina|elegante|boda|fiesta|evento|celebracion|graduacion|cumpleanos|noche/.test(q)) state.style = 'formal';
    if (/casual|informal|diario|relajado/.test(q)) state.style = 'casual';
    const cheaper = /barat|economi|menos caro/.test(q);
    const colors = new Set([...inventory.map(p => colorWord(p.color).split(' ')[0]),
      'rojo','azul','negro','blanco','verde','rosa','amarillo','morado','gris','naranja','violeta','turquesa','lila','marron']);
    const requests = new Map();
    const clauses = q.split(/\s+(?:y|con|pero)\s+|[,;]/);
    for (const clause of clauses) {
      let i = terms.findIndex(re => re.test(clause));
      const color = clause.split(/[^a-z]+/).find(c => colors.has(c));
      const size = clause.match(/talla\s+(xxl|xl|xs|s|m|l|\d{2})\b/)?.[1].toUpperCase();
      const keep = /conserv|manten|deja |no cambies/.test(clause);
      const negative = /no (?:me )?(?:gusta|quiero)|evita|sin |quita/.test(clause);
      const recolor = /otro color|cambia.*color|no me gusta el color/.test(clause);
      if (i < 0 && (color || size || recolor)) i = state.focus;
      if (i < 0) continue;
      state.focus = i;
      requests.set(i, {color, size, negative, keep, recolor});
      if (negative && color && !state.avoid[i].includes(color)) state.avoid[i].push(color);
      if (color && !negative) state.avoid[i] = state.avoid[i].filter(c => c !== color);
    }
    const editing = requests.size > 0 && before.length && !seed.length && before.every(p =>
      p.moneda === currency.value && [section.value, 'Unisex'].includes(p.seccion));
    const onlyKeep = [...requests.values()].every(r => r.keep);
    const options = roles.map((_, i) => {
      const {color, size, negative, keep, recolor} = requests.get(i) || {};
      if (editing && (keep || (!onlyKeep && !requests.has(i)))) return [before[i]].filter(p => p.stock > 0);
      if (seed[i]) return [seed[i]];
      const old = before[i];
      const pool = inventory.filter(p => {
        if (p.stock <= 0 || role(p) !== i || p.moneda !== currency.value || ![section.value, 'Unisex'].includes(p.seccion)) return false;
        const shade = colorWord(p.color);
        if (state.avoid[i].some(c => shade.includes(c))) return false;
        if ((color && !negative && !shade.includes(color)) || (size && p.talla.toUpperCase() !== size)) return false;
        if (!editing || !requests.has(i)) return true;
        if (p.id === old.id || (cheaper && p.precio >= old.precio)) return false;
        if (color || size || recolor) return size || p.color !== old.color;
        return modelKey(p) !== modelKey(old);
      });
      return pool;
    });
    const missing = options.findIndex(pool => !pool.length);
    if (missing >= 0) return say('No encuentro otra opción de ' + roles[missing].toLowerCase() + ' disponible con esos filtros. Prueba otro color, talla o sección.');
    const counts = new Map();
    for (const p of inventory) counts.set(modelKey(p), (counts.get(modelKey(p)) || 0) + 1);
    const score = (p, i) => {
      const old = before[i];
      let points = styleScore(p);
      if (counts.get(modelKey(p)) > 1) points += 2;
      if (p.ancho && p.largo) points++;
      if (editing && !onlyKeep && old && modelKey(old) === modelKey(p)) points += 10;
      if (old && old.talla === p.talla) points += 2;
      if ((!editing || onlyKeep) && !seed.length && old && modelKey(old) === modelKey(p)) points -= 6;
      if (i < 2 && get(i ? 'size-bottom' : 'size-top').value === p.talla) points += 4;
      return points;
    };
    // Limitar las combinaciones sin perder las opciones más económicas.
    const ranked = options.map((pool, i) => {
      const sorted = pool.map(p => ({ p, points: score(p, i) })).sort((a,b) => b.points - a.points);
      return unique([...sorted.slice(0, 22), ...sorted.sort((a,b) => a.p.precio - b.p.precio).slice(0, 6)]);
    });
    const seen = new Set(state.looks.map(l => l.ids.join(',')));
    const sameModels = items => before.length && items.every((p,i) => modelKey(p) === modelKey(before[i]));
    let best, highest = -Infinity;
    for (const a of ranked[0]) for (const b of ranked[1]) for (const c of ranked[2]) {
      const items = [a.p, b.p, c.p];
      const price = total(items);
      if (price > Number(budget.value) || (cheaper && before.length && price >= total(before))) continue;
      if ((!editing || onlyKeep) && !seed.length && seen.has(items.map(p => p.id).join(','))) continue;
      const points = cheaper ? -price : a.points + b.points + c.points + palette(items)
        - (!editing && sameModels(items) ? 30 : 0);
      if (points > highest) { highest = points; best = items; }
    }
    if (!best) return say('No hay otra combinación disponible dentro de ese límite. Puedes ajustar el presupuesto o recuperar un look anterior.');
    propose(best, editing && !onlyKeep && requests.size === 1 ? 'Cambié solo la pieza que pediste.' : 'Te propongo este conjunto.');
  }

  function previous(i) {
    if (!state.looks[i]) return say('Todavía no hay propuestas anteriores.');
    if (checking) return;
    state.active = i;
    settings(state.looks[i].settings);
    say('Recuperé la propuesta ' + (i + 1) + '.');
    render();
  }

  function picker(label, values, currentValue, change) {
    const wrap = node('label', label);
    const select = node('select');
    for (const [value, text, disabled] of values) {
      const option = new Option(text, value);
      option.disabled = disabled;
      select.add(option);
    }
    select.value = currentValue;
    select.addEventListener('change', () => change(select.value));
    wrap.append(select);
    return wrap;
  }

  function card(p, i) {
    const box = node('article', '', 'card');
    const img = button('', 'image-button', () => detail(p));
    img.setAttribute('aria-label', 'Ficha de ' + p.nombre);
    img.append(photo(p), node('span', roles[i], 'kind'));
    if (!p.imagenUrl) img.append(node('span', 'Imagen ilustrativa', 'illustration-note'));
    const body = node('div', '', 'card-body');
    const family = variants(p);
    const shades = unique(family.map(v => v.color));
    const available = shades.filter(c => c !== p.color && family.some(v => v.color === c && v.stock));
    const sizes = family.filter(v => v.color === p.color);
    const replace = v => {
      if (checking || !v) return render();
      const items = selected();
      items[i] = v;
      if (v.stock <= 0 || total(items) > Number(budget.value) || items.some(x => x.moneda !== currency.value)) {
        say('Esa variante no está disponible dentro de tu presupuesto y moneda.');
        return render();
      }
      state.focus = i;
      state.avoid[i] = [];
      say(roles[i] + ' · ' + v.color + ' · ' + v.talla, true);
      propose(items, 'Actualicé la variante.');
    };
    body.append(button(p.nombre, 'card-title', () => detail(p)),
      node('strong', money(p.precio,p.moneda), 'price'),
      picker('Color', shades.map(c => [c,c,!family.some(v => v.color === c && v.stock)]), p.color, color => {
        const choices = family.filter(v => v.color === color && v.stock);
        replace(choices.find(v => v.talla === p.talla) || choices[0]);
      }),
      node('small', available.length ? 'También en ' + available.join(', ') : 'Sin otros colores disponibles'),
      picker('Talla', sizes.map(v => [v.id, v.talla + (v.stock ? '' : ' · Agotada'), !v.stock]), p.id, id => replace(find(Number(id)))),
      node('small', stockText(p)), node('small', measures(p)),
      button('Cambiar ' + roles[i].toLowerCase(), 'replace', () => choose('Cambia ' + roles[i].toLowerCase())));
    box.append(img, body);
    return box;
  }

  function render() {
    const items = selected();
    const history = get('guide-history');
    history.replaceChildren(...state.looks.map((_, i) => {
      const b = button('Look ' + (i + 1), 'secondary', () => previous(i));
      b.setAttribute('aria-pressed', i === state.active);
      return b;
    }));
    get('guide-pieces').replaceChildren(...items.map(card));
    if (!items.length) get('guide-pieces').append(node('p', state.looks.length ?
      'El catálogo cambió. Solicita una nueva propuesta.' : 'Tu primera propuesta aparecerá aquí. Elige una sección y pulsa «Proponer look».', 'hint'));
    get('guide-summary').hidden = !items.length;
    get('guide-total').textContent = money(total(items), items[0]?.moneda);
    get('guide-send').textContent = 'Enviar';
    get('guide-next').hidden = !items.length;
  }

  async function confirmLook() {
    const items = selected();
    if (checking || !items.length || !get('guide-form').reportValidity()) return;
    if (items.some(p => p.moneda !== currency.value || ![section.value,'Unisex'].includes(p.seccion)) || total(items) > Number(budget.value))
      return say('Actualiza la propuesta según tu sección, moneda y presupuesto antes de confirmar.');
    if (basket.size && !confirm('¿Sustituir las prendas de tu cesta por este conjunto?')) return;
    checking = true;
    const activeKey = key();
    get('guide-buy').disabled = true;
    try {
      const fresh = await api('catalogo');
      if (activeKey !== key() || state.active < 0 || items.some((p,i) => selected()[i]?.id !== p.id)) return;
      const checked = items.map(p => fresh.find(v => v.id === p.id));
      if (checked.some((v,i) => !v?.stock || v.sku !== items[i].sku || v.precio !== items[i].precio ||
          v.moneda !== items[i].moneda || role(v) !== i || v.talla !== items[i].talla || v.color !== items[i].color)) {
        inventory = fresh;
        filterCatalog();
        render();
        return say('Cambió el precio, la variante o la disponibilidad. Revisa la propuesta antes de confirmar.');
      }
      basket = new Map(checked.map(v => [v.id,v]));
      get('basket-currency').value = items[0].moneda;
      updateBasketBudget(true);
      get('basket-budget').value = budget.value;
      saveBasket();
      get('basket-status').textContent = 'Tu look está en la cesta. No se ha realizado ningún pago.';
      state = defaults();
      save();
      restore();
      document.querySelector('nav [data-tab=basket]').click();
    } catch (error) { say('No se pudo verificar el catálogo. Tu conversación sigue aquí.'); }
    finally { checking = false; get('guide-buy').disabled = false; }
  }

  currency.onchange = () => { budget.value = currency.value === 'COP' ? 500000 : 150; };
  async function askAssistant(text) {
    const message = String(text || '').trim();
    if (!message || chatBusy) return;
    chatBusy = true;
    say(message, true);
    input.value = '';
    get('guide-send').disabled = true;
    try {
      const historial = state.messages.slice(-13, -1).map(([contenido, user]) => ({
        rol: user ? 'user' : 'assistant',
        contenido
      }));
      const result = await api('chat', {
        mensaje: message,
        historial,
        seccion: section.value,
        moneda: currency.value,
        presupuesto: Number(budget.value) || null,
        idsConjunto: selected().map(prenda => prenda.id)
      });
      say(result.respuesta || 'No recibí una respuesta del asistente.');
      // El motor actual aplica cambios concretos al look visible; Gemini mantiene la conversación.
      const solicitudNormalizada = normalize(message);
      const pideLookDirectamente = /(?:outfit|look|conjunto|otra propuesta|otra combinacion|mas opciones|mas barato|que me pongo|que puedo ponerme|como me visto)/.test(solicitudNormalizada);
      const pideRecomendacionParaOcasión = /(?:recomiend|recomendas|que me quedaria|que me quedaria bien|que me favorece|ponerme|vestirme|usar)/.test(solicitudNormalizada)
        && /(?:fiesta|evento|cena|boda|graduacion|cumpleanos|celebracion|oficina|trabajo|viaje|salida|noche|ocasion|ropa|prenda|look)/.test(solicitudNormalizada);
      const pidePrendasConcretas = /(?:quiero|busco|necesito|crea|creame|arma|armame|propone|propon|genera|generame|hazme|combina).*(?:camisa|blusa|pantalon|jean|accesorio|prenda|ropa|look|outfit|conjunto)/.test(solicitudNormalizada);
      const editaLook = /(?:cambia|cambiar|conserva|mantener).*(?:camisa|blusa|pantalon|jean|accesorio|prenda|color|talla)/.test(solicitudNormalizada);
      const solicitaLook = pideLookDirectamente || pideRecomendacionParaOcasión || pidePrendasConcretas || editaLook;
      if (solicitaLook) choose(message, [], false);
    } catch (error) {
      say(error.message || 'No pude conectar con el asistente. Inténtalo de nuevo.');
    } finally {
      chatBusy = false;
      get('guide-send').disabled = false;
      log.scrollTop = log.scrollHeight;
    }
  }

  get('guide-form').onsubmit = event => {
    event.preventDefault();
    askAssistant(input.value);
  };
  get('guide-next').onclick = () => choose('Otra propuesta');
  get('guide-buy').onclick = confirmLook;
  get('guide-import').onclick = () => {
    document.querySelector('nav [data-tab=guide]').click();
    if (!current) return;
    const pieces = current.piezas.map(piece => find(piece.prenda.id)).filter(Boolean);
    const department = pieces.find(p => p.seccion !== 'Unisex')?.seccion || get('section').value || 'Mujer';
    settings([department, get('currency').value, get('budget').value]);
    const seed = roles.map((_,i) => pieces.find(p => role(p) === i && p.stock > 0 &&
      p.moneda === currency.value && [department, 'Unisex'].includes(p.seccion)));
    choose('Continuar con las piezas compatibles del estudio', seed);
  };
  window.addEventListener('guide-login', () => {
    // La sesión de invitado puede continuar en la cuenta que acaba de iniciar sesión.
    if (state.messages.length) {
      try { sessionStorage.removeItem('zarastyle.guide.v1.guest'); } catch { /* Sesión en memoria. */ }
      save();
    } else restore();
  });
  window.addEventListener('guide-ready', restore);
  document.querySelector('nav [data-tab=guide]').addEventListener('click', () => { log.scrollTop = log.scrollHeight; });
  if (inventory.length) restore();
})();
