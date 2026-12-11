const pieces = window.guptaCatalogue;
const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const url = piece => piece.image;
const modal = $('dialog');
let modalItems = pieces;
let modalIndex = 0;

function fillModal(piece) {
  modalIndex = modalItems.indexOf(piece);
  $('#modal-prev').disabled = modalIndex < 1;
  $('#modal-next').disabled = modalIndex >= modalItems.length - 1;
  $('#modal-image').src = url(piece);
  $('#modal-image').alt = piece.name;
  $('#modal-category').textContent = piece.category;
  $('#modal-name').textContent = piece.name;
  $('#modal-description').textContent = piece.description;
  const message = 'Hi Gupta’s Rental Jewellery! I’d like to enquire about ' + piece.name + ' (' + piece.category + ', set #' + piece.id + '). Could you share the rental price and booking details?';
  $('#modal-contact').href = 'https://wa.me/919390467304?text=' + encodeURIComponent(message);
  $('.zoom').setAttribute('aria-pressed', 'false');
}
function showPiece(piece, collection = pieces) {
  modalItems = collection;
  fillModal(piece);
  modal.showModal();
}

$('#modal-prev').addEventListener('click', () => fillModal(modalItems[modalIndex - 1]));
$('#modal-next').addEventListener('click', () => fillModal(modalItems[modalIndex + 1]));
$('.close').addEventListener('click', () => modal.close());
modal.addEventListener('click', event => {
  if (event.target !== modal) return;
  const bounds = modal.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) modal.close();
});
$('.zoom').addEventListener('click', event => {
  const button = event.currentTarget;
  button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'));
});
