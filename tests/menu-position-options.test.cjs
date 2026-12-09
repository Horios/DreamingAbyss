'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {loadRuntime}=require('./headless-runtime.cjs'),root=path.resolve(__dirname,'..');

// v0.283: the game menu is always a bar along the bottom; the options page no longer offers a position choice.
test('menu position is fixed to bottom and the options page has no position setting',()=>{
 const r=loadRuntime(root,'index.html',{'emberwild-menu-position':'left'});
 assert.equal(r.run('getMenuPosition()'),'bottom');
 assert.equal(r.run('document.documentElement.dataset.menuPosition'),'desktop-bottom');
 assert.equal(r.values.get('emberwild-menu-position'),undefined);
 assert.equal(r.run('setMenuPosition("left")'),false);
 assert.equal(r.run('getMenuPosition()'),'bottom');
 r.run('selectSaveSlot(1);start(0);closeModal();');
 assert.doesNotMatch(r.run('optionsView()'),/功能列位置|data-menu-position-choice/);
 assert.deepEqual(r.errors,[]);
});

test('desktop stylesheet fixes the menu bar across the full screen bottom',()=>{
 const css=fs.readFileSync(path.join(root,'css/side-docks.css'),'utf8');
 assert.match(css,/#app>\.layout>aside\{position:fixed!important;left:0!important;right:0!important;bottom:0!important/);
});
