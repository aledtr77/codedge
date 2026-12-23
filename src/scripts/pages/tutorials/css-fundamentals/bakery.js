// The bakery page the whole guide builds. The full page and the individual
// labs read names and styles from here, so they cannot drift apart.
export function bakery(lang) {
  const L = (it, en) => (lang === 'it' ? it : en);
  const names = {
    card: L('scheda', 'card'),
    cards: L('schede', 'cards'),
    notice: L('avviso', 'notice'),
    menu: 'menu',
    badge: L('novita', 'badge'),
    price: L('prezzo', 'price'),
  };
  const text = {
    notice: L('Lunedì il forno è chiuso.', 'The bakery is closed on Mondays.'),
    intro: L('Pane e dolci, sfornati ogni mattina.', 'Bread and cakes, baked every morning.'),
  };
  const products = [
    [L('Pane di casa', 'House loaf'), L('Crosta spessa, lievito madre.', 'Thick crust, sourdough starter.')],
    [L('Focaccia', 'Focaccia'), L('Olio buono e sale grosso.', 'Good oil and coarse salt.')],
    [L('Crostata', 'Jam tart'), L('Marmellata di albicocche.', 'Apricot jam.')],
    [L('Biscotti', 'Biscuits'), L('Al burro, da inzuppare.', 'Buttery, made for dunking.')],
  ];
  const menu = `<nav class="menu">
  <a href="#${L('prodotti', 'products')}">${L('Prodotti', 'Products')}</a>
  <a href="#${L('orari', 'hours')}">${L('Orari', 'Hours')}</a>
  <a href="#${L('contatti', 'contact')}">${L('Contatti', 'Contact')}</a>
</nav>`;
  const cards = `<div class="${names.cards}">
${products.map(([name, detail]) => `  <article class="${names.card}">
    <h3>${name}</h3>
    <p>${detail}</p>
  </article>`).join('\n')}
</div>`;
  const page = `<h1>${L('Forno Marta', 'Marta’s Bakery')}</h1>
${menu}
<p>${text.intro}</p>
<p class="${names.notice}">${text.notice}</p>
<h2 id="${L('prodotti', 'products')}">${L('Prodotti', 'Products')}</h2>
${cards}`;
  const css = {
    text: `body {
  color: #3b2a20;
  background-color: #fff8ec;
  font-family: Georgia, serif;
  line-height: 1.5;
}
a {
  color: #8a3d12;
}
.${names.notice} {
  color: darkgreen;
}`,
    space: `.${names.card} {
  padding: 1rem;
  border: 1px solid tan;
  background-color: white;
}`,
    layout: `.menu {
  display: flex;
  gap: 1rem;
}
.${names.cards} {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
}`,
  };
  return { L, names, text, menu, cards, page, css };
}
