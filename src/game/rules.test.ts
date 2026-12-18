import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {render, output} from '../../scripts/generate-economy.ts'
import {board} from './board.ts'
import {move, rent} from './rules.ts'

test('generated board is current and has eight complete groups', () => {
  assert.equal(readFileSync(output, 'utf8'), render())
  assert.equal(board.spaces.length, 40)
  const properties = board.spaces.filter(s => s.type === 'Property')
  assert.deepEqual(Object.values(Object.groupBy(properties, s => s.group)).map(g => g!.length),
    [2,3,3,3,3,3,3,2])
  assert.equal(board.spaces[39].price, 40000)
  assert.equal(board.spaces[39].release, 22000)
  assert.equal(board.spaces[39].build, 21000)
})
test('district rents and mortgages', () => {
  assert.equal(rent(board,1,[1],7),200)
  assert.equal(rent(board,1,[1,3],7,0,true),0)
  assert.deepEqual([0,1,2,3,4].map(level => rent(board,1,[1,3],7,level)),
    [400,1000,3000,8000,10000])
  assert.equal(rent(board,39,[39],7),4550)
})
test('transport and utilities', () => {
  const fleet = [5,15,25,35]
  assert.deepEqual(fleet.map((_,i) => rent(board,5,fleet.slice(0,i+1),7)),[1000,2000,4000,8000])
  assert.equal(rent(board,12,[12],7),2800)
  assert.equal(rent(board,12,[12,28],7),7000)
})
test('crossing Market Open and consecutive doubles', () => {
  assert.deepEqual(move(board,36,[2,2]),{position:0,held:false,reward:20000,doubles:1})
  assert.equal(move(board,39,[2,3],2).doubles,0)
  const hold = {position:10,held:true,reward:0,doubles:0}
  assert.deepEqual(move(board,39,[2,2],2),hold)
  assert.deepEqual(move(board,26,[2,2]),hold)
  assert.equal(move(board,5,[2,3]).held,false)
  assert.throws(() => move(board,5,[0,3]))
})
