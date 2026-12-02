import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { RequirementFilters } from './RequirementFilters';

const noop = () => {};

function renderWith(input: string) {
  return renderToStaticMarkup(
    <RequirementFilters
      attendeesInput={input}
      onAttendeesChange={noop}
      requiredEquipment={[]}
      onToggleEquipment={noop}
    />
  );
}

describe('RequirementFilters inline validation', () => {
  it('shows the error message and aria-invalid for invalid inputs', () => {
    for (const input of ['12.5', '-3', '0']) {
      const html = renderWith(input);
      expect(html).toContain('aria-invalid="true"');
      expect(html).toContain('aria-describedby="attendees-error"');
      expect(html).toContain('Enter a whole number of 1 or more.');
    }
  });

  it('shows no error and no aria-invalid for valid or empty inputs', () => {
    for (const input of ['10', '']) {
      const html = renderWith(input);
      expect(html).not.toContain('aria-invalid');
      expect(html).not.toContain('aria-describedby');
      expect(html).not.toContain('Enter a whole number of 1 or more.');
    }
  });
});
