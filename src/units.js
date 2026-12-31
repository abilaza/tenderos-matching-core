// Unit conversion is intentionally allowlisted. No inferred prefixes or dimensions.
// Canonical values use SI-ish units; Celsius is the reference for temperature.
const units = new Map();
const define = (dimension, scale, offset, names) => {
  for (const name of names) units.set(name.normalize('NFKC'), { dimension, scale, offset });
};
define('length', 1, 0, ['m', 'м']);
define('length', 0.001, 0, ['mm', 'мм']);
define('length', 0.01, 0, ['cm', 'см']);
define('length', 0.0254, 0, ['in', 'inch']);
define('length', 0.3048, 0, ['ft']);
define('mass', 1, 0, ['kg', 'кг']);
define('mass', 0.001, 0, ['g', 'г']);
define('mass', 1000, 0, ['t', 'т']);
define('pressure', 1, 0, ['Pa', 'Па']);
define('pressure', 1000, 0, ['kPa', 'кПа']);
define('pressure', 1e6, 0, ['MPa', 'МПа']);
define('pressure', 1e5, 0, ['bar', 'бар']);
define('pressure', 6894.757293168, 0, ['psi']);
define('power', 1, 0, ['W', 'Вт']);
define('power', 0.001, 0, ['mW', 'мВт']);
define('power', 1000, 0, ['kW', 'кВт']);
define('power', 1e6, 0, ['MW', 'МВт']);
define('voltage', 1, 0, ['V', 'В']);
define('voltage', 0.001, 0, ['mV', 'мВ']);
define('voltage', 1000, 0, ['kV', 'кВ']);
define('current', 1, 0, ['A', 'А']);
define('current', 0.001, 0, ['mA', 'мА']);
define('frequency', 1, 0, ['Hz', 'Гц']);
define('frequency', 1000, 0, ['kHz', 'кГц']);
define('frequency', 1e6, 0, ['MHz', 'МГц']);
define('flow', 1, 0, ['m³/h', 'm3/h', 'м³/ч', 'м3/ч']);
define('flow', 0.06, 0, ['L/min', 'l/min', 'л/мин']);
define('flow', 3.6, 0, ['L/s', 'l/s', 'л/с']);
define('temperature', 1, 0, ['°C', '°С', 'degC']);
define('temperature', 1, -273.15, ['K']);
define('temperature', 5/9, -32*5/9, ['°F', 'degF']);
define('ratio', 0.01, 0, ['%']);
define('ratio', 1, 0, ['ratio']);
define('count', 1, 0, ['count', 'pcs', 'шт']);

export function convert(value, from, to) {
  if (!Number.isFinite(value) || typeof from !== 'string' || typeof to !== 'string') return null;
  const a = units.get(from.trim().normalize('NFKC'));
  const b = units.get(to.trim().normalize('NFKC'));
  if (!a || !b || a.dimension !== b.dimension) return null;
  const result = (value * a.scale + a.offset - b.offset) / b.scale;
  return Number.isFinite(result) ? result : null;
}
export function isSupportedUnit(unit) {
  return typeof unit === 'string' && units.has(unit.trim().normalize('NFKC'));
}
