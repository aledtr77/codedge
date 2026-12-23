import { bakery } from './bakery.js';

// Small examples: the visible CSS contains every rule that explains the result.
export function cssExperiments(lang) {
  const { L, names: n, text, menu, cards, page, css: pageCSS } = bakery(lang);
  const option = (value, label, detail) => ({ value, label, detail });
  const choice = (name, label, value, options) => ({ name, label, value, options });
  const reading = (label, value) => ({ label, value });
  const width = (doc, selector) => Math.round(doc.querySelector(selector).getBoundingClientRect().width);
  const colors = [option('sienna', 'sienna', L('Marrone, come la crosta', 'Brown, like the crust')), option('darkgreen', 'darkgreen', L('Verde scuro', 'Dark green'))];
  const cardBase = `
  .${n.card} { padding: 12px; border: 1px solid tan; background: white; }
  h3 { margin: 0; font-size: 1.05rem; }`;
  const oneCard = `<article class="${n.card}">\n  <h3>${L('Crostata', 'Jam tart')}</h3>\n  <p>${L('Marmellata di albicocche.', 'Apricot jam.')}</p>\n</article>`;
  const contrast = { '#c9b8a5': '1.8 : 1', '#3b2a20': '13 : 1' };

  return {
    journey: {
      scene: L('La pagina di Marta', 'Marta’s page'),
      height: 420,
      minWidth: 440,
      controls: [choice('stage', L('A che punto siamo?', 'How far along are we?'), 'html', [
        option('html', L('Solo HTML', 'HTML only'), L('La pagina che ti arriva', 'The page you receive')),
        option('text', L('+ Testo e colori', '+ Text and colors')),
        option('space', L('+ Spazi e bordi', '+ Spacing and borders')),
        option('layout', L('+ Disposizione', '+ Layout'), L('Il punto di arrivo', 'Where you will end up')),
      ])],
      preserveBrowserStyles: true,
      render: (s) => {
        const stages = ['text', 'space', 'layout'];
        const active = stages.slice(0, stages.indexOf(s.stage) + 1);
        return {
          html: page,
          css: active.length ? active.map((stage) => pageCSS[stage]).join('\n') : L('/* Ancora nessuna regola */', '/* No rules yet */'),
          note: {
            html: L('I contenuti ci sono tutti. L’aspetto è quello che il browser dà a qualsiasi pagina.', 'All the content is there. It looks the way the browser shows any page.'),
            text: L('Poche regole su testo e sfondo e la pagina ha già un carattere. L’avviso sul lunedì ora si nota.', 'A few rules for text and background and the page already has a character. The Monday notice now stands out.'),
            space: L('Ogni prodotto ha il suo riquadro, con un po’ d’aria intorno al testo.', 'Each product has its own box, with some breathing room around the text.'),
            layout: L('Il menu sta su una riga e i prodotti su due colonne. L’HTML è rimasto identico dall’inizio.', 'The menu sits on one row and the products in two columns. The HTML has not changed since the start.'),
          }[s.stage],
        };
      },
    },
    rule: {
      scene: L('Il benvenuto del forno', 'The bakery’s welcome line'),
      height: 90,
      controls: [choice('color', L('Valore di color', 'Value of color'), 'sienna', colors)],
      render: (s) => ({
        html: `<p>${text.intro}</p>`,
        css: `p {\n  color: ${s.color};\n}`,
        activeLines: [1],
        note: L(`È cambiata una parola sola, il valore. Il browser ora colora il paragrafo con ${s.color}.`, `Only one word changes, the value. The browser now paints the paragraph ${s.color}.`),
      }),
      inspect: (doc) => [reading(L('Colore visto dal browser', 'Color as the browser sees it'), doc.defaultView.getComputedStyle(doc.querySelector('p')).color)],
    },
    selectors: {
      scene: L('Benvenuto e avviso', 'Welcome line and notice'),
      height: 110,
      controls: [choice('selector', L('Chi deve diventare verde?', 'Which text should turn green?'), 'p', [
        option('p', 'p', L('Tutti i paragrafi', 'Every paragraph')),
        option('notice', `.${n.notice}`, L('Solo chi ha quella classe', 'Only those with that class')),
      ])],
      render: (s) => ({
        html: `<p>${text.intro}</p>\n<p class="${n.notice}">${text.notice}</p>`,
        css: `${s.selector === 'p' ? 'p' : `.${n.notice}`} {\n  color: darkgreen;\n}`,
        activeLines: [0],
        note: s.selector === 'p'
          ? L('Sono verdi tutti e due: per il selettore p un paragrafo vale l’altro.', 'Both are green: to the p selector, one paragraph is as good as another.')
          : L('Ora è verde solo l’avviso. Il punto dice al browser di cercare una classe.', 'Now only the notice is green. The dot tells the browser to look for a class.'),
      }),
    },
    cascade: {
      scene: L('Due regole per lo stesso avviso', 'Two rules for the same notice'),
      height: 90,
      controls: [choice('case', L('Quali regole si incontrano?', 'Which rules meet?'), 'specificity', [
        option('specificity', L('Una classe contro un tag', 'A class against a tag'), L(`.${n.notice} prima, p dopo`, `.${n.notice} first, p last`)),
        option('order', L('Due classi, ultima marrone', 'Two classes, brown last'), L('Stesso selettore', 'Same selector')),
        option('reverse', L('Due classi, ultima verde', 'Two classes, green last'), L('Ordine inverso', 'Reversed order')),
      ])],
      render: (s) => {
        const green = `.${n.notice} { color: darkgreen; }`;
        const brown = `${s.case === 'specificity' ? 'p' : `.${n.notice}`} { color: sienna; }`;
        return {
          html: `<p class="${n.notice}">${text.notice}</p>`,
          css: s.case === 'reverse' ? `${brown}\n${green}` : `${green}\n${brown}`,
          dimLines: [s.case === 'specificity' ? 1 : 0],
          note: s.case === 'specificity'
            ? L('Vince la classe, anche se è scritta prima: è più precisa del tag.', 'The class wins even though it comes first: it is more precise than the tag.')
            : L(`I due selettori sono uguali, quindi decide l’ordine. L’ultima regola dice ${s.case === 'order' ? 'marrone' : 'verde'}.`, `The two selectors are identical, so order decides. The last rule says ${s.case === 'order' ? 'brown' : 'green'}.`),
        };
      },
    },
    inheritance: {
      scene: L('Una scheda con dentro un paragrafo', 'A card with a paragraph inside'),
      height: 130,
      controls: [choice('own', L('Il paragrafo ha una sua regola?', 'Does the paragraph have its own rule?'), 'inherit', [
        option('inherit', L('No', 'No'), L('Prende il colore della scheda', 'It takes the card’s color')),
        option('own', L('Sì', 'Yes'), 'p { color: darkgreen; }'),
      ])],
      render: (s) => ({
        html: `<div class="${n.card}">\n  ${L('Focaccia', 'Focaccia')}\n  <p>${L('Olio buono e sale grosso.', 'Good oil and coarse salt.')}</p>\n</div>`,
        css: `.${n.card} {\n  color: sienna;\n  border: 2px solid sienna;\n  padding: 12px;\n}${s.own === 'own' ? '\np { color: darkgreen; }' : ''}`,
        note: s.own === 'own'
          ? L('Il paragrafo ora ha un colore suo e usa quello. Il resto della scheda rimane marrone.', 'The paragraph now has a color of its own and uses it. The rest of the card stays brown.')
          : L('Il colore è passato dalla scheda al paragrafo. Il bordo no: ne vedi uno solo, quello della scheda.', 'The color passed from the card to the paragraph. The border did not: you see only one, the card’s.'),
      }),
      inspect: (doc) => [reading(L('Bordo del paragrafo', 'Paragraph border'), doc.defaultView.getComputedStyle(doc.querySelector('p')).borderTopWidth)],
    },
    flow: {
      scene: L('Due etichette larghe 110px', 'Two labels 110px wide'),
      height: 120,
      controls: [choice('display', 'display', 'inline', ['inline', 'block', 'inline-block', 'none'].map((value) => option(value, value)))],
      render: (s) => ({
        html: `<span>${L('Novità', 'New')}</span>\n<span>${L('Integrale', 'Wholemeal')}</span>`,
        css: `span {\n  display: ${s.display};\n  width: 110px;\n  background-color: #f3dcc0;\n}`,
        activeLines: [1],
        note: ({
          inline: L('Le etichette stanno nella riga come due parole. La larghezza di 110px viene ignorata.', 'The labels sit in the line like two words. The 110px width is ignored.'),
          block: L('Ognuna va a capo e adesso è larga davvero 110px.', 'Each starts a new line and is now really 110px wide.'),
          'inline-block': L('Una via di mezzo: restano affiancate e rispettano i 110px.', 'A middle way: they stay side by side and respect the 110px.'),
          none: L('Sparite, senza lasciare nemmeno il posto vuoto. Nell’HTML però ci sono ancora.', 'Gone, without even leaving a gap. They are still in the HTML, though.'),
        })[s.display],
      }),
      inspect: (doc) => [reading(L('Larghezza della prima', 'Width of the first'), `${width(doc, 'span')}px`)],
    },
    box: {
      scene: L('La scheda del pane, misurata', 'The bread card, measured'),
      height: 130,
      minWidth: 290,
      base: '\n  strong { display: block; background: #f3dcc0; }',
      controls: [choice('sizing', 'box-sizing', 'content-box', [
        option('content-box', 'content-box', L('200px solo per il contenuto', '200px for the content alone')),
        option('border-box', 'border-box', L('200px per tutta la scatola', '200px for the whole box')),
      ])],
      render: (s) => ({
        html: `<div class="${n.card}">\n  <strong>${L('Pane di casa', 'House loaf')}</strong>\n</div>`,
        css: `.${n.card} {\n  box-sizing: ${s.sizing};\n  width: 200px;\n  padding: 20px;\n  border: 2px solid sienna;\n  margin: 16px;\n}`,
        activeLines: [1],
        note: s.sizing === 'content-box'
          ? L('La fascia chiara è il contenuto: 200px. Padding e bordo si aggiungono fuori e la scheda arriva a 244px.', 'The light band is the content: 200px. Padding and border are added outside it, and the card reaches 244px.')
          : L('Ora i 200px comprendono tutto. A stringersi è il contenuto, che scende a 156px.', 'Now the 200px include everything. The content is what shrinks, down to 156px.'),
      }),
      inspect: (doc) => [
        reading(L('Scheda, bordo compreso', 'Card, border included'), `${width(doc, `.${n.card}`)}px`),
        reading(L('Contenuto', 'Content'), `${width(doc, 'strong')}px`),
      ],
    },
    units: {
      scene: L('Una scheda larga metà del suo contenitore', 'A card half as wide as its container'),
      height: 100,
      minWidth: 430,
      base: `\n  .${n.cards} { background: #f3dcc0; }`,
      controls: [choice('width', L('Larghezza del contenitore', 'Container width'), '240', [option('240', '240px'), option('400', '400px')])],
      render: (s) => ({
        html: `<div class="${n.cards}">\n  <div class="${n.card}">${L('Focaccia', 'Focaccia')}</div>\n</div>`,
        css: `.${n.cards} {\n  width: ${s.width}px;\n}\n.${n.card} {\n  width: 50%;\n  background-color: white;\n}`,
        activeLines: [1],
        note: L(`Il contenitore è largo ${s.width}px, la scheda ${Number(s.width) / 2}px. La sua regola dice sempre 50%.`, `The container is ${s.width}px wide, the card ${Number(s.width) / 2}px. Its rule always says 50%.`),
      }),
      inspect: (doc) => [reading(L('Contenitore', 'Container'), `${width(doc, `.${n.cards}`)}px`), reading(L('Scheda', 'Card'), `${width(doc, `.${n.card}`)}px`)],
    },
    text: {
      scene: L('La storia del forno', 'The bakery’s story'),
      height: 170,
      controls: [
        choice('line', 'line-height', '1', [option('1', '1', L('Righe attaccate', 'Tight lines')), option('1.6', '1.6', L('Righe con più aria', 'Lines with more air'))]),
        choice('color', 'color', '#c9b8a5', [option('#c9b8a5', '#c9b8a5', L('Beige chiaro', 'Pale beige')), option('#3b2a20', '#3b2a20', L('Marrone scuro', 'Dark brown'))]),
      ],
      render: (s) => ({
        html: `<p>${L('Marta impasta alle quattro del mattino. Alle sette il pane è sul banco e il profumo arriva fino in fondo alla via.', 'Marta kneads the dough at four in the morning. By seven the bread is on the counter and you can smell it all the way down the street.')}</p>`,
        css: `p {\n  line-height: ${s.line};\n  color: ${s.color};\n}`,
        activeLines: [1, 2],
        note: s.line === '1.6' && s.color === '#3b2a20'
          ? L('Adesso si legge senza strizzare gli occhi. Il testo è lo stesso di prima.', 'Now you can read it without squinting. The text is the same as before.')
          : L('Manca ancora qualcosa. Prova a cambiare entrambi i valori e rileggi la frase.', 'Something is still missing. Try changing both values and read the sentence again.'),
      }),
      inspect: (doc, s) => [reading(L('Contrasto con lo sfondo', 'Contrast with the background'), contrast[s.color])],
    },
    states: {
      scene: L('Prenota il pane', 'Reserve your bread'),
      height: 130,
      controls: [],
      render: () => ({
        html: `<label for="email">${L('La tua email', 'Your email')}</label>\n<input id="email" type="email">\n<p><a href="#">${L('Vedi gli orari', 'See the opening hours')}</a></p>`,
        css: 'a {\n  color: #8a3d12;\n}\na:hover {\n  color: darkgreen;\n}\n:focus-visible {\n  outline: 3px solid darkgreen;\n  outline-offset: 2px;\n}',
        note: L('Tocca il campo o arrivaci con Tab: compare il contorno verde. Con il mouse, passa anche sul link.', 'Tap the field or reach it with Tab: the green outline appears. With a mouse, hover over the link too.'),
      }),
    },
    flex: {
      scene: L('Il menu del forno', 'The bakery menu'),
      height: 150,
      minWidth: 280,
      base: '\n  a { padding: 4px 8px; background: #f3dcc0; color: #6b2f0e; }',
      controls: [
        choice('direction', 'flex-direction', 'row', [option('row', 'row', L('In riga', 'In a row')), option('column', 'column', L('In colonna', 'In a column'))]),
        choice('justify', 'justify-content', 'flex-start', [option('flex-start', 'flex-start'), option('center', 'center'), option('space-between', 'space-between')]),
      ],
      render: (s) => ({
        html: menu,
        css: `.menu {\n  display: flex;\n  flex-direction: ${s.direction};\n  justify-content: ${s.justify};\n  gap: 8px;\n}`,
        activeLines: [2, 3],
        note: s.direction === 'column'
          ? L('L’asse principale ora è verticale. justify-content non mostra differenze, perché il menu è alto quanto le sue voci e in verticale non avanza spazio.', 'The main axis is now vertical. justify-content makes no difference because the menu is only as tall as its links, so there is no spare vertical space.')
          : ({
            'flex-start': L('Le voci partono da sinistra e lo spazio che avanza resta tutto a destra.', 'The links start from the left and all the spare space stays on the right.'),
            center: L('Lo spazio che avanza si divide in parti uguali ai due lati.', 'The spare space is split evenly between the two sides.'),
            'space-between': L('La prima e l’ultima voce vanno ai bordi. Lo spazio finisce in mezzo.', 'The first and last links go to the edges. The space ends up in between.'),
          })[s.justify],
      }),
    },
    grid: {
      scene: L('I prodotti sul banco', 'The products on the counter'),
      height: 200,
      minWidth: 360,
      base: cardBase,
      controls: [choice('columns', 'grid-template-columns', '1fr', [
        option('1fr', '1fr', L('Una colonna', 'One column')),
        option('1fr 1fr', '1fr 1fr', L('Due colonne uguali', 'Two equal columns')),
        option('2fr 1fr', '2fr 1fr', L('La prima larga il doppio', 'The first twice as wide')),
      ])],
      render: (s) => ({
        html: cards,
        css: `.${n.cards} {\n  display: grid;\n  grid-template-columns: ${s.columns};\n  gap: 12px;\n}`,
        activeLines: [2],
        note: ({
          '1fr': L('Una colonna, quattro righe: i prodotti stanno uno sotto l’altro.', 'One column, four rows: the products are stacked.'),
          '1fr 1fr': L('Il browser riempie la prima riga con pane e focaccia, poi passa alla seconda. L’ordine è quello dell’HTML.', 'The browser fills the first row with the loaf and focaccia, then moves to the second. The order is the one in the HTML.'),
          '2fr 1fr': L('La prima colonna riceve due parti dello spazio, la seconda una.', 'The first column gets two shares of the space, the second gets one.'),
        })[s.columns],
      }),
      inspect: (doc) => [reading(L('Colonne misurate', 'Measured columns'), doc.defaultView.getComputedStyle(doc.querySelector(`.${n.cards}`)).gridTemplateColumns)],
    },
    responsive: {
      scene: L('Una finestra che si allarga', 'A window getting wider'),
      height: 200,
      base: cardBase,
      controls: [choice('width', L('Larghezza della finestra', 'Window width'), '360', [
        option('360', '360px', L('Un telefono', 'A phone')),
        option('639', '639px', L('Manca un pixel', 'One pixel short')),
        option('640', '640px', L('La soglia', 'The threshold')),
      ])],
      render: (s) => ({
        html: cards,
        css: `.${n.cards} {\n  display: grid;\n  gap: 12px;\n}\n@media (min-width: 640px) {\n  .${n.cards} {\n    grid-template-columns: 1fr 1fr;\n  }\n}`,
        activeLines: Number(s.width) >= 640 ? [4, 5, 6, 7, 8] : [0, 1, 2, 3],
        note: Number(s.width) >= 640
          ? L('Con 640px la condizione diventa vera e le colonne sono due. Le regole di prima valgono ancora: la distanza tra le schede è la stessa.', 'At 640px the condition becomes true and there are two columns. The earlier rules still apply: the gap between the cards is the same.')
          : L(`A ${s.width}px la condizione è falsa. Il browser salta il blocco @media e lascia una colonna.`, `At ${s.width}px the condition is false. The browser skips the @media block and keeps one column.`),
      }),
      inspect: (doc) => [reading(L('Finestra', 'Window'), `${doc.defaultView.innerWidth}px`), reading('min-width: 640px', doc.defaultView.matchMedia('(min-width: 640px)').matches ? L('vera', 'true') : L('falsa', 'false'))],
    },
    debug: {
      scene: L('L’avviso che non vuole diventare verde', 'The notice that refuses to turn green'),
      height: 90,
      controls: [choice('fix', L('Che cosa provi?', 'What do you try?'), 'none', [
        option('none', L('Niente, guardo', 'Nothing, just look')),
        option('value', L('Cambio il colore', 'Change the color')),
        option('important', L('Aggiungo !important', 'Add !important')),
        option('name', L('Ricontrollo il nome', 'Check the name again')),
      ])],
      render: (s) => {
        const selector = s.fix === 'name' ? n.notice : L('aviso', 'notce');
        const value = { value: 'limegreen', important: 'darkgreen !important' }[s.fix] || 'darkgreen';
        return {
          html: `<p class="${n.notice}">${text.notice}</p>`,
          css: `p {\n  color: sienna;\n}\n.${selector} {\n  color: ${value};\n}`,
          activeLines: [s.fix === 'name' ? 3 : 4],
          note: ({
            none: L('L’avviso è ancora marrone. Leggi il selettore lettera per lettera e confrontalo con l’HTML.', 'The notice is still brown. Read the selector letter by letter and compare it with the HTML.'),
            value: L('Ancora marrone. Il valore andava già bene: la regola non raggiunge nessun elemento.', 'Still brown. The value was fine already: the rule reaches no element.'),
            important: L('Ancora marrone. !important dà più forza a una regola, ma questa non sta colpendo niente.', 'Still brown. !important gives a rule more force, but this one is not hitting anything.'),
            name: L('Mancava una lettera nel nome della classe. Ora il selettore trova l’avviso.', 'The class name was missing a letter. Now the selector finds the notice.'),
          })[s.fix],
        };
      },
    },
    position: {
      scene: L('Un’etichetta sulla crostata', 'A badge on the jam tart'),
      height: 150,
      base: `${cardBase}\n  .${n.badge} { padding: 2px 8px; background: darkgreen; color: white; font-size: 0.8rem; }`,
      controls: [choice('position', L('position dell’etichetta', 'Badge position'), 'static', [
        option('static', 'static', L('Sta in fila con gli altri', 'In line with the rest')),
        option('absolute', 'absolute', L('Esce dalla fila', 'Leaves the line')),
      ])],
      render: (s) => ({
        html: oneCard.replace('\n  <h3>', `\n  <div class="${n.badge}">${L('Novità', 'New')}</div>\n  <h3>`),
        css: `.${n.card} {\n  position: relative;\n}\n.${n.badge} {\n  position: ${s.position};\n  top: 8px;\n  right: 8px;\n}`,
        activeLines: [4],
        note: s.position === 'static'
          ? L('L’etichetta occupa una riga intera e spinge giù il titolo. top e right non hanno effetto.', 'The badge takes up a whole row and pushes the title down. top and right have no effect.')
          : L('L’etichetta va nell’angolo e il titolo sale al suo posto, come se lei non ci fosse.', 'The badge goes to the corner and the title moves up, as if the badge were not there.'),
      }),
      inspect: (doc) => [reading(L('Distanza del titolo dall’alto', 'Title distance from the top'), `${Math.round(doc.querySelector('h3').getBoundingClientRect().top - doc.querySelector(`.${n.card}`).getBoundingClientRect().top)}px`)],
    },
    variables: {
      scene: L('Nome e prezzo, stesso colore', 'Name and price, same color'),
      height: 120,
      base: cardBase,
      controls: [choice('color', '--accent', 'sienna', colors)],
      render: (s) => ({
        html: `<article class="${n.card}">\n  <h3>${L('Pane di casa', 'House loaf')}</h3>\n  <p class="${n.price}">${L('4 € al chilo', '€4 per kilo')}</p>\n</article>`,
        css: `:root { --accent: ${s.color}; }\nh3 { color: var(--accent); }\n.${n.price} { color: var(--accent); }`,
        activeLines: [0],
        note: L('Hai cambiato una riga sola. Nome e prezzo leggono lì il loro colore e si aggiornano insieme.', 'You changed a single line. The name and the price both read their color from there and update together.'),
      }),
    },
    motion: {
      scene: L('Una scheda che si solleva', 'A card that lifts'),
      height: 150,
      base: `${cardBase}\n  body { padding-top: 28px; }`,
      controls: [
        choice('transition', 'transition', 'none', [option('none', 'none', L('Scatta', 'It jumps')), option('transform 300ms ease', 'transform 300ms ease', L('Scivola', 'It glides'))]),
        choice('raised', L('Posizione della scheda', 'Card position'), 'no', [option('no', L('A riposo', 'At rest')), option('yes', L('Sollevata', 'Lifted'))]),
      ],
      render: (s) => ({
        html: s.raised === 'yes' ? oneCard.replace(`class="${n.card}"`, `class="${n.card} ${L('sollevata', 'lifted')}"`) : oneCard,
        css: `.${n.card} {\n  transition: ${s.transition};\n}\n.${L('sollevata', 'lifted')} {\n  transform: translateY(-16px);\n}\n@media (prefers-reduced-motion: reduce) {\n  .${n.card} { transition: none; }\n}`,
        activeLines: [1],
        note: s.transition === 'none'
          ? L('Senza transizione la scheda cambia posto di colpo. Prova a sollevarla e a rimetterla giù.', 'Without a transition the card changes place at once. Try lifting it and putting it back.')
          : L('Il punto di arrivo è lo stesso, ma la scheda ci mette 300 millisecondi. Se hai chiesto al dispositivo di ridurre i movimenti, continua a scattare.', 'The destination is the same, but the card takes 300 milliseconds to get there. If your device is set to reduce motion, it still jumps.'),
      }),
      sync: (doc, s) => doc.querySelector(`.${n.card}`).classList.toggle(L('sollevata', 'lifted'), s.raised === 'yes'),
    },
  };
}
