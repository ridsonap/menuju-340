import assert from 'node:assert/strict';
import test from 'node:test';
import { newCalc, press } from '../js/lib/calc.js';

const run = (keys, calc = newCalc()) => keys.split(' ').reduce(press, calc);
const shows = (keys, expected) => assert.equal(run(keys).display, expected, keys);

// Examples 1, 2, 3, 5 and 6 of the ETS on-screen calculator guidelines.
test('it follows the order of operations', () => {
  shows('1 + 2 * 4 =', '9');
  shows('4 + 6 . 7 3 / 2 =', '7.365');
  shows('6 . 7 3 / 2 = + 4 =', '7.365');
});

test('parentheses and the sign key', () => {
  shows('( 8 . 4 + 9 . 3 ) / 7 0 = neg', '-0.2528571');
  shows('8 . 4 + 9 . 3 = / 7 0 = neg', '-0.2528571');
  shows('2 * ( 3 + ( 4 - 1 ) * 2 ) =', '18');
  shows('1 5 neg * 1 5 neg * 1 5 neg =', '-3375');
});

test('the root applies to what is on the display', () => {
  shows('2 1 * 2 1 + 5 4 * 5 4 = sqrt', '57.939624');
  shows('4 + 9 sqrt =', '7');
});

test('a result can be used in the next calculation', () => {
  shows('6 * 5 2 8 0 / 3 6 0 0 =', '8.8');
  shows('6 * 5 2 8 0 =', '31680');
  shows('6 * 5 2 8 0 = / 3 6 0 0 =', '8.8');
  shows('2 + 3 = 7 + 1 =', '8');
});

test('memory adds up and is recalled', () => {
  const calc = run('4 3 * 6 0 = M+ 2 1 * 8 0 = M+ 1 6 * 1 0 0 = M+ MR');
  assert.equal(calc.display, '5860');
  assert.equal(calc.memory, 5860);
  assert.equal(run('/ ( 4 3 + 2 1 + 1 6 ) =', calc).display, '73.25');
  assert.equal(run('MC MR', calc).display, '0');
});

test('undefined results show ERROR until C is pressed', () => {
  shows('5 / 0 =', 'ERROR');
  shows('9 neg sqrt', 'ERROR');
  const stuck = run('5 / 0 = 7 + 1 = CE');
  assert.equal(stuck.display, 'ERROR');
  assert.equal(run('C 7 + 1 =', stuck).display, '8');
});

test('the display holds eight digits', () => {
  shows('1 2 3 4 5 6 7 8 9', '12345678');
  shows('9 9 9 9 9 9 9 9 + 1 =', 'ERROR');
  shows('9 9 9 9 9 9 9 9 neg - 1 =', 'ERROR');
  shows('1 / 9 9 9 9 9 9 9 9 =', '0');
  shows('2 / 3 =', '0.6666667');
  shows('1 / 8 =', '0.125');
  shows('1 / 1 0 0 0 0 0 0 0 =', '0.0000001');
  shows('2 5 0 0 0 0 0 0 * 2 =', '50000000');
});

test('rounding on the display does not spoil the calculation', () => {
  shows('1 / 3 = * 3 =', '1');
});

test('typing corrections', () => {
  shows('5 + * 2 =', '10');
  shows('5 + 9 CE 3 =', '8');
  shows('0 0 7', '7');
  shows('. 5 . 2 +', '0.52');
  shows('3 =  =', '3');
  shows('2 * ( 3 + 4 =', '14');
  shows(') 5', '5');
  shows('2 * ( - 3 ) =', '-6');
  shows('1 5 neg 2', '-152');
  shows('0 neg', '0');
});
