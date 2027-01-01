import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import QrisRoundUpSimulator from '@/components/QrisRoundUpSimulator';

function getControls() {
  return {
    input: screen.getByLabelText('Nominal belanja (Rp)') as HTMLInputElement,
    slider: screen.getByLabelText(
      'Geser untuk mengubah nominal belanja',
    ) as HTMLInputElement,
  };
}

describe('QrisRoundUpSimulator', () => {
  it('derives every output synchronously from the nominal 89800', () => {
    render(<QrisRoundUpSimulator />);
    const { input, slider } = getControls();

    fireEvent.change(input, { target: { value: '89800' } });

    expect(input.value).toBe('89.800');
    expect(slider.value).toBe('89800');
    expect(screen.getByText('+Rp200')).toBeTruthy();
    expect(screen.getByText('+200 XP')).toBeTruthy();
    expect(screen.getByText('Rp90.000')).toBeTruthy();
    expect(screen.getByText('Rp120')).toBeTruthy();
    expect(screen.getByText('Rp80')).toBeTruthy();
    expect(
      screen.getByRole('img', {
        name: 'Alokasi tabungan: Emas Digital Rp120, Reksadana Pasar Uang Rp80',
      }),
    ).toBeTruthy();
    // No delayed/outgoing value from a previous calculation may linger.
    expect(screen.queryByText('+Rp1.500')).toBeNull();
  });

  it('does not leave stale 63500 outputs after jumping to 89800 or vice versa', () => {
    render(<QrisRoundUpSimulator />);
    const { input, slider } = getControls();

    fireEvent.change(input, { target: { value: '63500' } });
    expect(input.value).toBe('63.500');
    expect(screen.getByText('+Rp1.500')).toBeTruthy();
    expect(screen.getByText('+1.500 XP')).toBeTruthy();
    expect(screen.getByText('Rp65.000')).toBeTruthy();
    expect(screen.getByText('Rp900')).toBeTruthy();
    expect(screen.getByText('Rp600')).toBeTruthy();

    fireEvent.change(slider, { target: { value: '89800' } });
    expect(input.value).toBe('89.800');
    expect(slider.value).toBe('89800');
    expect(screen.getByText('+Rp200')).toBeTruthy();
    expect(screen.getByText('+200 XP')).toBeTruthy();
    expect(screen.getByText('Rp90.000')).toBeTruthy();
    expect(screen.getByText('Rp120')).toBeTruthy();
    expect(screen.getByText('Rp80')).toBeTruthy();
    expect(screen.queryByText('+Rp1.500')).toBeNull();
    expect(screen.queryByText('Rp900')).toBeNull();
    expect(screen.queryByText('Rp600')).toBeNull();
  });

  it('keeps presets, input, slider and outputs aligned', () => {
    render(<QrisRoundUpSimulator />);
    const { input, slider } = getControls();

    fireEvent.click(screen.getByRole('button', { name: /Indomaret Rp43.500/ }));
    expect(input.value).toBe('43.500');
    expect(slider.value).toBe('43500');
    expect(screen.getByText('+Rp1.500')).toBeTruthy();
    expect(screen.getByText('+1.500 XP')).toBeTruthy();
    expect(screen.getByText('Rp45.000')).toBeTruthy();
    expect(screen.getByText('Rp900')).toBeTruthy();
    expect(screen.getByText('Rp600')).toBeTruthy();

    fireEvent.change(slider, { target: { value: '89800' } });
    expect(input.value).toBe('89.800');
    expect(screen.getByText('+Rp200')).toBeTruthy();
    expect(screen.queryByText('+Rp1.500')).toBeNull();
  });
});
