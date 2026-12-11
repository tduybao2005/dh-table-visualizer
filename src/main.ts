import { computeChain } from './dh';
import { createDHTable, type DHTableState } from './dhTable';
import { chainExtent, niceScale, WORLD_RADIUS } from './layout';
import { buildRobot } from './robotView';
import { createScene } from './scene';

const initial: DHTableState = {
  convention: 'standard',
  rows: [
    { a: 0, alpha: 90, d: 4, theta: 0 },
    { a: 4, alpha: 0, d: 0, theta: 30 },
    { a: 3, alpha: 0, d: 0, theta: -45 },
  ],
};

const view = createScene(document.querySelector<HTMLElement>('#scene')!);
const gridScale = document.querySelector<HTMLElement>('#grid-scale')!;

function update({ rows, convention }: DHTableState) {
  const chain = computeChain(rows, convention);
  view.setRobot(buildRobot(chain));
  const cell = niceScale(chainExtent(chain)) / WORLD_RADIUS;
  gridScale.textContent = `1 ô lưới = ${Number(cell.toPrecision(6))}`;
}

createDHTable(document.querySelector<HTMLElement>('#dh-table')!, initial, update);
document.querySelector('#reset-camera')!.addEventListener('click', () => view.resetCamera());
update(initial);
