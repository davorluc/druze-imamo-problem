import { expect } from '@playwright/test';

export async function pressAndHold(phone, button) {
  await button.scrollIntoViewIfNeeded();
  const box = await button.boundingBox();
  await phone.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await phone.mouse.down();
}

// Only combine clues rendered on the individual phones, never the server state.
async function readPanels(phones, roles) {
  const panels = await Promise.all(phones.map(phone => phone.locator('[data-panel-role]').evaluate(node => ({ ...node.dataset }))));
  const squad = Object.fromEntries(panels.map(({ panelRole }, i) => [panelRole, phones[i]]));
  expect(Object.keys(squad).sort()).toEqual(roles.slice(0, phones.length).sort());
  return { squad, clues: Object.assign({}, ...panels) };
}

export async function solveRadio(phones) {
  const { squad, clues } = await readPanels(phones, ['operator', 'reader', 'auth', 'antenna', 'caller', 'scout']);
  const { operator, auth, antenna } = squad;
  const { frequency, bearing, call } = clues;
  const response = await auth.locator(`[data-call-row="${call}"]`).getAttribute('data-response');
  const confirm = operator.locator('[data-panel-confirm]');
  await operator.locator(`[data-frequency-choice="${frequency}"]`).click();
  await operator.locator(`[data-response-choice="${response}"]`).click();
  await expect(confirm).toBeDisabled();
  await antenna.locator(`[data-bearing-choice="${bearing}"]`).click();
  await expect(confirm).toBeEnabled();
  await confirm.click();
  return operator;
}

export async function solveWire(phones) {
  const { squad, clues } = await readPanels(phones, ['operator', 'reader', 'color', 'power', 'symbolKey', 'colorKey']);
  const { operator, reader, color, power } = squad;
  const symbol = clues.symbol ?? await reader.locator(`[data-symbol-row="${clues.symbolCode}"]`).getAttribute('data-symbol');
  const shade = clues.color ?? await color.locator(`[data-color-row="${clues.colorCode}"]`).getAttribute('data-color');
  await operator.locator(`[data-wire-symbol="${symbol}"][data-wire-color="${shade}"]`).click();
  const confirm = operator.locator('[data-panel-confirm]');
  await expect(confirm).toBeDisabled();
  await pressAndHold(power, power.locator('[data-panel-power]'));
  try {
    await expect(confirm).toBeEnabled();
    await confirm.click();
    await expect(power.locator('[data-panel-power]')).toBeHidden();
  } finally {
    await power.mouse.up();
  }
}

export async function solvePuzzle(phones) {
  const clues = await Promise.all(phones.map(phone => phone.locator('.puzzle-phone').evaluate(root =>
    root.querySelector('.puzzle-clue')?.textContent.split(' · ') ?? null)));
  expect(clues.filter(Boolean)).toHaveLength(phones.length - 1);
  const operator = phones[clues.indexOf(null)];
  const reports = await operator.locator('.puzzle-progress span').allTextContents();
  expect(reports).toHaveLength(phones.length);
  const byRole = Object.fromEntries(clues.filter(Boolean));
  const values = reports.slice(1).map(report => byRole[report.split(' · ')[1]].trim());

  let submit;
  if (await operator.locator('[data-puzzle="scope"]').isVisible()) {
    const scope = operator.locator('[data-puzzle="scope"]');
    const post = scope.getByRole('button', { name: values.join(', '), exact: true });
    // The accessible markers ignore pointer input; aim on the landscape itself.
    const position = await post.evaluate(node => ({ x: node.offsetLeft, y: node.offsetTop }));
    await scope.click({ position });
    submit = operator.locator('[data-puzzle="fire"]');
  } else if (await operator.locator('.stamp-choices').isVisible()) {
    submit = operator.locator(`[data-stamp="${values.join('-')}"]`);
  } else {
    for (const value of values) {
      const direction = value.match(/NORTH|EAST|SOUTH|WEST/)[0];
      await operator.locator(`[data-bearing="${direction}"]`).click();
    }
    submit = operator.locator('[data-puzzle="send"]');
  }
  await expect(submit).toBeDisabled();
  await Promise.all(phones.filter(phone => phone !== operator).map(phone => phone.locator('[data-puzzle="ready"]').click()));
  await expect(submit).toBeEnabled();
  await submit.click();
}
