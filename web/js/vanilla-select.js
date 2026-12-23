/* ============================================================
   Vanilla Select · Sifenboot
   Select accesible con búsqueda. Mantiene el <select> original
   para el envío del formulario y dispara change para HTMX.
   ============================================================ */
(function () {
    'use strict';

    let uid = 0;

    class VanillaSelect {
        constructor(select) {
            this.select = select;
            this.uid = ++uid;
            this.wrapper = null;
            this.control = null;
            this.dropdown = null;
            this.searchWrapper = null;
            this.searchInput = null;
            this.optionsList = null;
            this.options = [];
            this.activeIndex = -1;
            this.label = null;
            this.init();
        }

        init() {
            this.createDOM();
            this.bindEvents();
            this.select.classList.add('vanilla-select-original');
            this.select.setAttribute('tabindex', '-1');
            this.select.setAttribute('aria-hidden', 'true');
            this.select._vanilla = this;
            this.refresh();
        }

        createDOM() {
            const select = this.select;

            this.wrapper = document.createElement('div');
            this.wrapper.className = 'vanilla-select-wrapper';
            if (select.style.maxWidth) this.wrapper.style.maxWidth = select.style.maxWidth;
            select.parentNode.insertBefore(this.wrapper, select);
            this.wrapper.appendChild(select);

            this.control = document.createElement('div');
            this.control.className = 'vs-control';
            this.control.tabIndex = 0;
            this.control.setAttribute('role', 'combobox');
            this.control.setAttribute('aria-haspopup', 'listbox');
            this.control.setAttribute('aria-expanded', 'false');
            this.control.innerHTML = '<span class="vs-value vs-placeholder"></span><span class="vs-arrow" aria-hidden="true">▼</span>';
            this.wrapper.appendChild(this.control);

            this.dropdown = document.createElement('div');
            this.dropdown.className = 'vs-dropdown';
            this.dropdown.id = 'vs-listbox-' + this.uid;
            this.control.setAttribute('aria-controls', this.dropdown.id);
            this.wrapper.appendChild(this.dropdown);

            this.searchWrapper = document.createElement('div');
            this.searchWrapper.className = 'vs-search';
            this.searchInput = document.createElement('input');
            this.searchInput.type = 'text';
            this.searchInput.placeholder = 'Buscar...';
            this.searchInput.autocomplete = 'off';
            this.searchInput.setAttribute('aria-label', 'Buscar opciones');
            this.searchWrapper.appendChild(this.searchInput);
            this.dropdown.appendChild(this.searchWrapper);

            this.optionsList = document.createElement('ul');
            this.optionsList.className = 'vs-options';
            this.optionsList.id = 'vs-options-' + this.uid;
            this.optionsList.setAttribute('role', 'listbox');
            this.dropdown.appendChild(this.optionsList);

            this.label = this.findLabel();
            if (this.label) {
                if (!this.label.id) this.label.id = 'vs-label-' + this.uid;
                this.control.setAttribute('aria-labelledby', this.label.id);
                this.label.addEventListener('click', (e) => {
                    e.preventDefault();
                    this.control.focus();
                });
            } else {
                const labelText = select.getAttribute('aria-label') || select.name || 'Seleccionar';
                this.control.setAttribute('aria-label', labelText);
            }
        }

        findLabel() {
            if (this.select.id) {
                const byFor = document.querySelector('label[for="' + this.select.id.replace(/"/g, '\\"') + '"]');
                if (byFor) return byFor;
            }
            const group = this.select.closest('.clay-field, .form-group');
            return group ? group.querySelector('.clay-label, .form-label') : null;
        }

        refresh() {
            const valueSpan = this.control.querySelector('.vs-value');
            this.optionsList.innerHTML = '';
            this.options = [];
            this.activeIndex = -1;

            const originalOptions = Array.from(this.select.querySelectorAll('option'));
            originalOptions.forEach((opt) => {
                if (opt.hidden || opt.disabled) return;

                const li = document.createElement('li');
                li.className = 'vs-option';
                li.id = 'vs-option-' + this.uid + '-' + this.options.length;
                li.dataset.value = opt.value;
                li.dataset.label = opt.textContent.trim();
                li.setAttribute('role', 'option');
                li.setAttribute('aria-selected', opt.selected ? 'true' : 'false');

                const group = opt.parentElement && opt.parentElement.tagName === 'OPTGROUP'
                    ? opt.parentElement.label
                    : '';
                li.dataset.group = group;

                if (group) {
                    const nombre = document.createElement('span');
                    nombre.textContent = opt.textContent.trim();
                    const nivel = document.createElement('span');
                    nivel.className = 'vs-group';
                    nivel.textContent = group;
                    li.appendChild(nombre);
                    li.appendChild(nivel);
                } else {
                    li.textContent = opt.textContent;
                }

                if (opt.selected) li.classList.add('is-selected');
                this.optionsList.appendChild(li);
                this.options.push(li);
            });

            const selected = this.select.selectedOptions[0];
            if (selected && selected.value !== '') {
                valueSpan.textContent = selected.textContent.trim();
                valueSpan.classList.remove('vs-placeholder');
            } else {
                const first = originalOptions[0];
                valueSpan.textContent = first ? first.textContent.trim() : '';
                valueSpan.classList.add('vs-placeholder');
            }

            const disabled = this.select.disabled;
            this.wrapper.classList.toggle('is-disabled', disabled);
            this.control.setAttribute('aria-disabled', disabled ? 'true' : 'false');
            this.control.setAttribute('aria-required', this.select.required ? 'true' : 'false');
            this.control.setAttribute('aria-invalid', this.wrapper.classList.contains('is-invalid') ? 'true' : 'false');
            this.control.tabIndex = disabled ? -1 : 0;
            if (disabled) this.closeDropdown(false);
        }

        bindEvents() {
            this.control.addEventListener('click', (e) => {
                e.stopPropagation();
                if (this.select.disabled) return;
                if (this.isOpen()) this.closeDropdown(false);
                else this.openDropdown();
            });

            this.control.addEventListener('keydown', (e) => {
                if (this.select.disabled) return;

                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (!this.isOpen()) {
                        this.openDropdown();
                    } else if (!this.searchWrapper.hidden) {
                        this.searchInput.focus();
                    } else {
                        const active = this.options[this.activeIndex] || this.visibleOptions()[0];
                        if (active) this.selectOption(active);
                    }
                } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                    e.preventDefault();
                    if (!this.isOpen()) {
                        this.openDropdown();
                    } else if (!this.searchWrapper.hidden) {
                        this.searchInput.focus();
                    } else {
                        this.moveActive(e.key === 'ArrowUp' ? -1 : 1);
                    }
                } else if (e.key === 'Escape' && this.isOpen()) {
                    e.preventDefault();
                    this.closeDropdown(true);
                } else if (e.key === 'Tab' && this.isOpen()) {
                    this.closeDropdown(false);
                }
            });

            this.searchInput.addEventListener('input', () => {
                this.filterOptions(this.searchInput.value.toLowerCase());
            });

            this.searchInput.addEventListener('keydown', (e) => {
                if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    this.moveActive(1);
                } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    this.moveActive(-1);
                } else if (e.key === 'Enter') {
                    e.preventDefault();
                    const active = this.options[this.activeIndex] || this.visibleOptions()[0];
                    if (active) this.selectOption(active);
                } else if (e.key === 'Escape') {
                    e.preventDefault();
                    this.closeDropdown(true);
                } else if (e.key === 'Tab') {
                    this.closeDropdown(false);
                }
            });

            this.dropdown.addEventListener('click', (e) => e.stopPropagation());
            this.optionsList.addEventListener('click', (e) => {
                const li = e.target.closest('.vs-option');
                if (li && !li.classList.contains('is-hidden')) this.selectOption(li);
            });

            this.select.addEventListener('invalid', () => {
                this.control.focus();
                this.wrapper.classList.add('is-invalid');
                this.control.setAttribute('aria-invalid', 'true');
            });
            this.select.addEventListener('change', () => {
                this.wrapper.classList.remove('is-invalid');
                this.control.setAttribute('aria-invalid', 'false');
            });
        }

        openDropdown() {
            document.querySelectorAll('.vanilla-select-wrapper.is-open').forEach((wrapper) => {
                if (wrapper === this.wrapper) return;
                const other = wrapper.querySelector('select');
                if (other && other._vanilla) other._vanilla.closeDropdown(false);
            });
            this.wrapper.classList.add('is-open');
            this.control.setAttribute('aria-expanded', 'true');
            this.searchInput.value = '';
            this.filterOptions('');
            this.setActiveToSelected();
            if (!this.searchWrapper.hidden) {
                this.searchInput.focus();
                this.searchInput.select();
            }
        }

        closeDropdown(focusControl) {
            this.wrapper.classList.remove('is-open');
            this.control.setAttribute('aria-expanded', 'false');
            this.searchInput.value = '';
            this.filterOptions('');
            this.clearActive();
            if (focusControl) this.control.focus();
        }

        isOpen() {
            return this.wrapper.classList.contains('is-open');
        }

        visibleOptions() {
            return this.options.filter((li) => !li.classList.contains('is-hidden'));
        }

        setActiveToSelected() {
            const selected = this.options.find((li) => li.classList.contains('is-selected'));
            const list = this.visibleOptions();
            const target = selected && !selected.classList.contains('is-hidden')
                ? selected
                : list[0];
            if (target) {
                this.activeIndex = list.indexOf(target);
                target.classList.add('is-active');
                target.scrollIntoView({ block: 'nearest' });
            }
        }

        clearActive() {
            this.options.forEach((li) => li.classList.remove('is-active'));
            this.activeIndex = -1;
        }

        moveActive(delta) {
            const list = this.visibleOptions();
            if (!list.length) return;
            const current = this.activeIndex;
            this.clearActive();
            const next = current === -1
                ? (delta > 0 ? 0 : list.length - 1)
                : (current + delta + list.length) % list.length;
            this.activeIndex = next;
            const li = list[next];
            li.classList.add('is-active');
            li.scrollIntoView({ block: 'nearest' });
        }

        filterOptions(query) {
            let hasVisible = false;
            this.options.forEach((li) => {
                const text = (li.dataset.label + ' ' + (li.dataset.group || '')).toLowerCase();
                const match = text.includes(query);
                li.classList.toggle('is-hidden', !match);
                if (match) hasVisible = true;
            });

            this.clearActive();
            const noResults = this.dropdown.querySelector('.vs-no-results');
            if (!hasVisible && query) {
                if (!noResults) {
                    const div = document.createElement('div');
                    div.className = 'vs-no-results';
                    div.textContent = 'Sin resultados';
                    this.dropdown.appendChild(div);
                }
            } else if (noResults) {
                noResults.remove();
            }
        }

        selectOption(li) {
            this.options.forEach((opt) => {
                opt.classList.remove('is-selected');
                opt.setAttribute('aria-selected', 'false');
            });
            li.classList.add('is-selected');
            li.setAttribute('aria-selected', 'true');

            const valueSpan = this.control.querySelector('.vs-value');
            valueSpan.textContent = li.dataset.label || li.textContent;
            valueSpan.classList.toggle('vs-placeholder', li.dataset.value === '');

            this.select.value = li.dataset.value;
            this.select.dispatchEvent(new Event('change', { bubbles: true }));
            this.wrapper.classList.remove('is-invalid');
            this.control.setAttribute('aria-invalid', 'false');
            this.closeDropdown(true);
        }
    }

    function initVanillaSelects(root) {
        const scope = root && root.querySelectorAll ? root : document;
        scope.querySelectorAll('select.clay-select, select.form-select').forEach((select) => {
            if (select.multiple || select.dataset.vanillaInit) return;
            select.dataset.vanillaInit = 'true';
            new VanillaSelect(select);
        });
    }

    document.addEventListener('click', () => {
        document.querySelectorAll('.vanilla-select-wrapper.is-open').forEach((wrapper) => {
            const select = wrapper.querySelector('select');
            if (select && select._vanilla) select._vanilla.closeDropdown(false);
        });
    });

    if (document.body) {
        document.body.addEventListener('htmx:afterSwap', () => {
            initVanillaSelects(document);
            document.querySelectorAll('select[data-vanilla-init]').forEach((select) => {
                if (select._vanilla) select._vanilla.refresh();
            });
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => initVanillaSelects(document));
    } else {
        initVanillaSelects(document);
    }

    window.VanillaSelect = VanillaSelect;
    window.initVanillaSelects = initVanillaSelects;
})();
