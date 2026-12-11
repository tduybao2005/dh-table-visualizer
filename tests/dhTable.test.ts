import { beforeEach, expect, test, vi } from 'vitest';
import type { DHRow } from '../src/dh';
import { createDHTable, parseNumber, type DHTableState } from '../src/dhTable';

let onChange = vi.fn<(state: DHTableState) => void>();

const q = (selector: string) => document.querySelector<HTMLInputElement>(selector)!;
const qAll = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
const lastState = () => onChange.mock.lastCall![0];

/** Dựng bảng mới; mỗi số là giá trị a của một hàng. */
function mount(...aValues: number[]) {
  document.body.innerHTML = '<div id="root"></div>';
  onChange = vi.fn<(state: DHTableState) => void>();
  const rows: DHRow[] = aValues.map((a) => ({ a, alpha: 0, d: 0, theta: 0 }));
  createDHTable(document.querySelector<HTMLElement>('#root')!, { rows, convention: 'standard' }, onChange);
}

function type(selector: string, value: string) {
  q(selector).value = value;
  q(selector).dispatchEvent(new Event('input', { bubbles: true }));
}

function select(selector: string, value: string) {
  q(selector).value = value;
  q(selector).dispatchEvent(new Event('change', { bubbles: true }));
}

function pressEnter(selector: string) {
  q(selector).focus();
  q(selector).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
}

beforeEach(() => mount(1));

test('parseNumber', () => {
  expect(parseNumber('0,5')).toBe(0.5);
  expect(parseNumber(' -12.5 ')).toBe(-12.5);
  expect(parseNumber('')).toBe(0);
  for (const bad of ['-', 'abc', 'pi/2', '1,2,3', '1e999']) expect(parseNumber(bad)).toBeNull();
});

test('không báo thay đổi lúc khởi tạo', () => {
  expect(q('[data-row="1"][data-col="a"]').value).toBe('1');
  expect(onChange).not.toHaveBeenCalled();
});

test('gõ số thì báo thay đổi và không tạo lại ô đang gõ', () => {
  const before = q('[data-row="1"][data-col="a"]');
  type('[data-row="1"][data-col="a"]', '0,5');
  expect(lastState().rows[0].a).toBe(0.5);
  expect(q('[data-row="1"][data-col="a"]')).toBe(before);
});

test('giá trị sai thì báo đỏ và giữ giá trị cũ', () => {
  type('[data-row="1"][data-col="d"]', '-');
  expect(q('[data-row="1"][data-col="d"]').getAttribute('aria-invalid')).toBe('true');
  expect(onChange).not.toHaveBeenCalled();
  type('[data-row="1"][data-col="d"]', '-3');
  expect(q('[data-row="1"][data-col="d"]').hasAttribute('aria-invalid')).toBe(false);
  expect(lastState().rows[0].d).toBe(-3);
});

test('xoá hàng giữa thì đánh số lại', () => {
  mount(1, 2, 3);
  q('[data-delete="2"]').click();
  expect(lastState().rows.map((r) => r.a)).toEqual([1, 3]);
  expect(qAll('th[data-row-label]').map((e) => e.textContent)).toEqual(['1', '2']);
});

test('Enter đi a→alpha→d→theta, hết hàng cuối thì thêm hàng', () => {
  pressEnter('[data-row="1"][data-col="a"]');
  expect(document.activeElement).toBe(q('[data-row="1"][data-col="alpha"]'));
  pressEnter('[data-row="1"][data-col="theta"]');
  expect(lastState().rows).toHaveLength(2);
  expect(document.activeElement).toBe(q('[data-row="2"][data-col="a"]'));
});

test('thêm hàng, xoá hết, đổi quy ước', () => {
  q('#add-row').click();
  expect(lastState().rows).toHaveLength(2);
  q('#clear-rows').click();
  expect(lastState().rows).toEqual([]);
  select('#convention', 'modified');
  expect(lastState().convention).toBe('modified');
});

test('tiêu đề cột đổi theo quy ước', () => {
  const headers = () => qAll('th[data-col-label]').map((e) => e.textContent);
  expect(headers()).toEqual(['aᵢ', 'αᵢ', 'dᵢ', 'θᵢ']);
  select('#convention', 'modified');
  expect(headers()).toEqual(['aᵢ₋₁', 'αᵢ₋₁', 'dᵢ', 'θᵢ']);
});

test('cạnh số hàng có ô màu trùng màu link', () => {
  mount(...Array.from({ length: 9 }, () => 1));
  const swatch = (row: number) =>
    qAll('th[data-row-label]')[row - 1].querySelector<HTMLElement>('.dh-swatch')!.style.backgroundColor;
  expect(swatch(1)).toBe('rgb(245, 158, 11)'); // #f59e0b
  expect(swatch(2)).toBe('rgb(139, 92, 246)'); // #8b5cf6
  expect(swatch(9)).toBe(swatch(1)); // hết 8 màu thì lặp lại
});
