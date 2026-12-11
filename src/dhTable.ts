import type { Convention, DHRow } from './dh';
import { LINK_COLORS } from './robotView';

export interface DHTableState { rows: DHRow[]; convention: Convention }

const COLUMNS = ['a', 'alpha', 'd', 'theta'] as const;
type Column = (typeof COLUMNS)[number];

const HEADERS: Record<Convention, Record<Column, string>> = {
  standard: { a: 'aᵢ', alpha: 'αᵢ', d: 'dᵢ', theta: 'θᵢ' },
  modified: { a: 'aᵢ₋₁', alpha: 'αᵢ₋₁', d: 'dᵢ', theta: 'θᵢ' },
};

const NUMBER_PATTERN = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;

/** Đọc số người dùng gõ: rỗng → 0, sai → null. Chấp nhận dấu phẩy thập phân. */
export function parseNumber(text: string): number | null {
  const normalized = text.trim().replace(',', '.');
  if (normalized === '') return 0;
  if (!NUMBER_PATTERN.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

/** Dựng bảng DH trong `root`; gọi `onChange` mỗi khi dữ liệu hợp lệ thay đổi. */
export function createDHTable(
  root: HTMLElement,
  initial: DHTableState,
  onChange: (s: DHTableState) => void,
): void {
  const rows = initial.rows.map((row) => ({ ...row }));
  let convention = initial.convention;

  root.innerHTML = `
    <div class="dh-convention">
      <label for="convention">Quy ước</label>
      <select id="convention">
        <option value="standard">DH chuẩn (Standard)</option>
        <option value="modified">DH cải tiến (Modified)</option>
      </select>
    </div>
    <table class="dh-table">
      <thead>
        <tr>
          <th scope="col">Hàng</th>
          ${COLUMNS.map((col) => `<th scope="col" data-col-label="${col}"></th>`).join('')}
          <th></th>
        </tr>
      </thead>
      <tbody></tbody>
    </table>
    <div class="dh-actions">
      <button type="button" id="add-row">+ Thêm hàng</button>
      <button type="button" id="clear-rows">Xoá hết</button>
    </div>
    <p class="dh-note">α, θ tính bằng độ; a, d cùng một đơn vị dài bất kỳ</p>
  `;

  const select = root.querySelector<HTMLSelectElement>('#convention')!;
  const tbody = root.querySelector('tbody')!;

  const emit = () => onChange({ rows: rows.map((row) => ({ ...row })), convention });

  function cell(row: number, col: Column): HTMLInputElement | null {
    return tbody.querySelector<HTMLInputElement>(`input[data-row="${row}"][data-col="${col}"]`);
  }

  function renderHeaders() {
    for (const col of COLUMNS) {
      root.querySelector(`[data-col-label="${col}"]`)!.textContent = HEADERS[convention][col];
    }
  }

  function renderRows() {
    tbody.innerHTML = rows
      .map((row, index) => {
        const n = index + 1;
        const color = LINK_COLORS[index % LINK_COLORS.length];
        const cells = COLUMNS.map(
          (col) => `<td><input type="text" inputmode="decimal" autocomplete="off"
            data-row="${n}" data-col="${col}" value="${row[col]}" aria-label="${col} hàng ${n}"></td>`,
        );
        return `<tr>
          <th scope="row" data-row-label><span class="dh-swatch" style="background-color: ${color}"></span>${n}</th>
          ${cells.join('')}
          <td><button type="button" class="dh-delete" data-delete="${n}" aria-label="Xoá hàng ${n}">×</button></td>
        </tr>`;
      })
      .join('');
  }

  function addRow() {
    rows.push({ a: 0, alpha: 0, d: 0, theta: 0 });
    renderRows();
    emit();
  }

  tbody.addEventListener('input', (event) => {
    const input = event.target as HTMLInputElement;
    const value = parseNumber(input.value);
    if (value === null) {
      input.setAttribute('aria-invalid', 'true');
      return;
    }
    input.removeAttribute('aria-invalid');
    rows[Number(input.dataset.row) - 1][input.dataset.col as Column] = value;
    emit();
  });

  tbody.addEventListener('focusin', (event) => {
    if (event.target instanceof HTMLInputElement) event.target.select();
  });

  tbody.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || !(event.target instanceof HTMLInputElement)) return;
    event.preventDefault();
    const row = Number(event.target.dataset.row);
    const next = COLUMNS[COLUMNS.indexOf(event.target.dataset.col as Column) + 1];
    if (next) {
      cell(row, next)?.focus();
      return;
    }
    if (row === rows.length) addRow();
    cell(row + 1, 'a')?.focus();
  });

  tbody.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLElement>('[data-delete]');
    if (!button) return;
    rows.splice(Number(button.dataset.delete) - 1, 1);
    renderRows();
    emit();
  });

  select.addEventListener('change', () => {
    convention = select.value as Convention;
    renderHeaders();
    emit();
  });

  root.querySelector('#add-row')!.addEventListener('click', addRow);
  root.querySelector('#clear-rows')!.addEventListener('click', () => {
    rows.length = 0;
    renderRows();
    emit();
  });

  select.value = convention;
  renderHeaders();
  renderRows();
}
