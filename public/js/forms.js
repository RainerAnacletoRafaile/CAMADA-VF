document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-toggle-password]').forEach((button) => {
    button.addEventListener('click', () => {
      const input = document.getElementById(button.dataset.togglePassword);
      if (!input) return;
      input.type = input.type === 'password' ? 'text' : 'password';
      const icon = button.querySelector('i');
      if (icon) icon.className = input.type === 'password' ? 'bi bi-eye' : 'bi bi-eye-slash';
    });
  });

  const list = document.getElementById('puppy-list');
  const addButton = document.getElementById('add-puppy');
  if (list && addButton) {
    const renumber = () => {
      [...list.querySelectorAll('[data-puppy-row]')].forEach((row, index) => {
        row.querySelectorAll('[name]').forEach((input) => {
          input.name = input.name.replace(/cachorros\[\d+\]/, `cachorros[${index}]`).replace(/foto_\d+/, `foto_${index}`);
        });
        const remove = row.querySelector('[data-remove-puppy]');
        if (remove) remove.disabled = list.querySelectorAll('[data-puppy-row]').length === 1;
      });
    };
    addButton.addEventListener('click', () => {
      const count = list.querySelectorAll('[data-puppy-row]').length;
      if (count >= 10) return alert('Puedes registrar hasta 10 cachorros por camada.');
      const index = count;
      const row = document.createElement('div');
      row.className = 'puppy-form-row';
      row.setAttribute('data-puppy-row', '');
      row.innerHTML = `
        <div class="row g-3 align-items-end">
          <div class="col-md-3"><label class="form-label">Color *</label><input class="form-control" name="cachorros[${index}][color]" maxlength="25" placeholder="Color" required></div>
          <div class="col-md-3"><label class="form-label">Raza (opcional)</label><input class="form-control" name="cachorros[${index}][raza]" maxlength="30" placeholder="Raza"></div>
          <div class="col-md-2"><label class="form-label">Sexo</label><select class="form-select" name="cachorros[${index}][sexo]"><option value="no_especificado">No especificado</option><option value="macho">Macho</option><option value="hembra">Hembra</option></select></div>
          <div class="col-md-3"><label class="form-label">Fotografía (opcional)</label><input class="form-control" type="file" name="foto_${index}" accept="image/png,image/jpeg,image/webp"></div>
          <div class="col-md-1"><button class="btn btn-outline-danger w-100" type="button" data-remove-puppy aria-label="Eliminar cachorro"><i class="bi bi-trash"></i></button></div>
        </div>`;
      list.appendChild(row);
      renumber();
    });
    list.addEventListener('click', (event) => {
      const button = event.target.closest('[data-remove-puppy]');
      if (button && list.querySelectorAll('[data-puppy-row]').length > 1) {
        button.closest('[data-puppy-row]').remove();
        renumber();
      }
    });
  }
});
