import { parseNominatimAddress } from './location';

describe('parseNominatimAddress', () => {
  it('extracts road, house number, and city from Nominatim payload', () => {
    expect(
      parseNominatimAddress({
        address: {
          road: 'Rua da Escola Politecnica',
          house_number: '42',
          city: 'Lisbon',
        },
      }),
    ).toEqual({
      address: 'Rua da Escola Politecnica 42',
      city: 'Lisbon',
    });
  });

  it('falls back to town/display_name when road is absent', () => {
    expect(
      parseNominatimAddress({
        display_name: 'Praca da Alegria, Lisbon, Portugal',
        address: { town: 'Sintra' },
      }),
    ).toEqual({
      address: 'Praca da Alegria',
      city: 'Sintra',
    });
  });
});
