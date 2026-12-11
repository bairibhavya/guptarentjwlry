const categories = ['All pieces', ...new Set(pieces.map(piece => piece.category))];
const catalogueGrid = $('.catalogue-grid');
const filters = $('.catalogue-toolbar .filters');

function showCollection(category) {
  const selected = category === 'All pieces' ? pieces : pieces.filter(piece => piece.category === category);
  for (const button of filters.children) {
    button.setAttribute('aria-pressed', String(button.textContent === category));
  }
  $('#catalogue-count').textContent = selected.length === 1 ? '1 set' : selected.length + ' sets';
  catalogueGrid.replaceChildren(...selected.map(piece => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'catalogue-card';
    const image = document.createElement('img');
    image.src = url(piece);
    image.alt = '';
    const categoryLabel = document.createElement('span');
    categoryLabel.className = 'catalogue-category';
    categoryLabel.textContent = piece.category;
    const title = document.createElement('span');
    title.className = 'catalogue-name';
    title.textContent = piece.name;
    card.append(image, categoryLabel, title);
    card.addEventListener('click', () => showPiece(piece, selected));
    return card;
  }));
}

for (const category of categories) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = category;
  button.addEventListener('click', () => showCollection(category));
  filters.append(button);
}

showCollection('All pieces');
