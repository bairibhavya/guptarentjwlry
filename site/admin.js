const $ = selector => document.querySelector(selector);
const endpoint = '/api/admin/jewellery';
const form = $('#jewellery-form');
const editor = $('#item-editor');
const dialog = $('#delete-dialog');
const status = $('#admin-status');
let editing = null;
let removing = null;

async function request(method = 'GET', suffix = '', body) {
  const options = {method, credentials:'same-origin'};
  if (body) {
    options.headers = {'content-type':'application/json'};
    options.body = JSON.stringify(body);
  }
  const response = await fetch(endpoint + suffix, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Unable to complete this request.');
  return data;
}

function action(label, handler) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'text-link';
  button.textContent = label;
  button.addEventListener('click', handler);
  return button;
}

function edit(item = null) {
  editing = item;
  form.reset();
  $('#editor-title').textContent = item ? 'Edit jewellery' : 'Add jewellery';
  for (const name of ['name','category','description','image']) {
    form.elements.namedItem(name).value = item?.[name] || '';
  }
  editor.hidden = false;
  editor.scrollIntoView({block:'nearest'});
  form.elements.namedItem('name').focus({preventScroll:true});
}

function markForRemoval(item) {
  removing = item;
  $('#delete-description').textContent = 'Remove ' + item.name + ' from the collections?';
  dialog.showModal();
}

async function load(message) {
  const pieces = await request();
  $('.admin-list').replaceChildren(...pieces.map(piece => {
    const row = document.createElement('li');
    const image = document.createElement('img');
    image.src = piece.image;
    image.alt = '';
    const details = document.createElement('div');
    const name = document.createElement('strong');
    name.textContent = piece.name;
    const label = document.createElement('p');
    label.textContent = piece.category + ' · Set #' + piece.id;
    details.append(name,label);
    const actions = document.createElement('div');
    actions.className = 'admin-actions';
    actions.append(action('Edit',() => edit(piece)),action('Remove',() => markForRemoval(piece)));
    row.append(image,details,actions);
    return row;
  }));
  $('#category-options').replaceChildren(...[...new Set(pieces.map(piece => piece.category))].map(category => {
    const option = document.createElement('option');
    option.value = category;
    return option;
  }));
  status.textContent = message || (pieces.length + (pieces.length === 1 ? ' jewellery set' : ' jewellery sets'));
}

$('#new-item').addEventListener('click', () => edit());
$('#cancel-editor').addEventListener('click', () => { editor.hidden = true; });
$('#cancel-remove').addEventListener('click', () => dialog.close());

const galleryPhoto = $('#gallery-photo');
const cameraPhoto = $('#camera-photo');
galleryPhoto.addEventListener('change', () => { if (galleryPhoto.files.length) cameraPhoto.value = ''; });
cameraPhoto.addEventListener('change', () => { if (cameraPhoto.files.length) galleryPhoto.value = ''; });

async function uploadPhoto(file) {
  if (file.size > 4000000) throw new Error('Photo must be 4 MB or smaller.');
  const response = await fetch('/api/admin/image', {
    method:'POST', credentials:'same-origin',
    headers:{'content-type':'application/octet-stream'}, body:file,
  });
  if (response.status === 413) throw new Error('Photo must be 4 MB or smaller.');
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Photo upload failed.');
  return data.image;
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  const save = event.submitter;
  save.disabled = true;
  try {
    const data = Object.fromEntries(new FormData(form));
    const photo = galleryPhoto.files[0] || cameraPhoto.files[0];
    if (photo) {
      status.textContent = 'Uploading photo…';
      data.image = await uploadPhoto(photo);
      form.elements.namedItem('image').value = data.image;
      galleryPhoto.value = '';
      cameraPhoto.value = '';
    }
    if (!data.image.trim()) throw new Error('Choose a photo or enter an image address.');
    if (editing) {
      await request('PUT','/' + editing.id,{...data,revision:editing.revision});
    } else await request('POST','',data);
    editor.hidden = true;
    await load('Jewellery saved.');
  } catch (error) {
    status.textContent = error.message;
  } finally {
    save.disabled = false;
  }
});

$('#confirm-remove').addEventListener('click', async event => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    await request('DELETE','/' + removing.id,{revision:removing.revision});
    dialog.close();
    editor.hidden = true;
    await load('Jewellery removed from the collections.');
  } catch (error) {
    dialog.close();
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

load().catch(error => { status.textContent = error.message; });
