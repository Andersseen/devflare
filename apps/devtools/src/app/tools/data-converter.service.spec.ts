import { DataConverter } from './data-converter.service';

describe('DataConverter', () => {
  const converter = new DataConverter();

  it('converts a JSON array to CSV with a header row', () => {
    const { csv, error } = converter.jsonToCsv(
      JSON.stringify([
        { name: 'Ada', year: 1815 },
        { name: 'Grace', year: 1906 },
      ]),
    );

    expect(error).toBeUndefined();
    expect(csv).toBe('name,year\nAda,1815\nGrace,1906');
  });

  it('reports invalid JSON instead of throwing', () => {
    const { csv, error } = converter.jsonToCsv('{not json');
    expect(csv).toBe('');
    expect(error).toMatch(/^Invalid JSON:/);
  });

  it('converts CSV to typed JSON', () => {
    const { json, error } = converter.csvToJson('name,year\nAda,1815\n');

    expect(error).toBeUndefined();
    expect(JSON.parse(json)).toEqual([{ name: 'Ada', year: 1815 }]);
  });

  it('round-trips JSON through CSV', () => {
    const rows = [
      { a: 1, b: 'x' },
      { a: 2, b: 'y' },
    ];
    const { csv } = converter.jsonToCsv(JSON.stringify(rows));
    expect(JSON.parse(converter.csvToJson(csv).json)).toEqual(rows);
  });

  it('accepts a CSV with a single column', () => {
    const { json, error } = converter.csvToJson('email\na@x.dev\nb@x.dev\n');
    expect(error).toBeUndefined();
    expect(JSON.parse(json)).toEqual([
      { email: 'a@x.dev' },
      { email: 'b@x.dev' },
    ]);
  });

  it('still reports a CSV that is really broken', () => {
    expect(converter.csvToJson('a,b\n1\n').error).toMatch(/^CSV Error:/);
  });

  it('keeps codes as text and turns only real numbers into numbers', () => {
    const { json } = converter.csvToJson(
      'zip,phone,id,day,price,n,ok,empty\n00700,+34600,12345678901234567890,2026-01-02T03:04:05Z,1.50,-2.5,TRUE,\n',
    );
    expect(JSON.parse(json)).toEqual([
      {
        zip: '00700',
        phone: '+34600',
        id: '12345678901234567890',
        day: '2026-01-02T03:04:05Z',
        price: 1.5,
        n: -2.5,
        ok: true,
        empty: null,
      },
    ]);
  });

  it('flattens nested objects and writes lists as JSON', () => {
    const { csv } = converter.jsonToCsv(
      JSON.stringify([{ a: 1, b: { c: 2, d: { e: 3 } }, tags: ['x', 'y'] }]),
    );
    expect(csv).toBe('a,b.c,b.d.e,tags\n1,2,3,"[""x"",""y""]"');
    expect(csv).not.toContain('[object Object]');
  });

  it('writes the columns of every row, not only of the first', () => {
    expect(converter.jsonToCsv('[{"a":1},{"a":2,"b":3}]').csv).toBe(
      'a,b\n1,\n2,3',
    );
  });

  it('takes one object or a list of rows, and explains what does not fit', () => {
    expect(converter.jsonToCsv('{"a":{"b":1}}').csv).toBe('a.b\n1');
    expect(converter.jsonToCsv('[["a","b"],[1,2]]').csv).toBe('a,b\n1,2');
    expect(converter.jsonToCsv('[]').csv).toBe('');
    expect(converter.jsonToCsv('[1,2]').error).toMatch(/list of objects/);
  });

  it('prettifies JSON and rejects invalid input', () => {
    expect(converter.prettifyJson('{"a":1}').pretty).toBe('{\n  "a": 1\n}');
    expect(converter.prettifyJson('nope').error).toMatch(/^Invalid JSON:/);
  });
});
