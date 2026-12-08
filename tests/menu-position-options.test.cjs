'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {loadRuntime}=require('./headless-runtime.cjs'),root=path.resolve(__dirname,'..');

test('menu position setting defaults to left, switches between left/top/bottom, persists across reloads and syncs via storage events',()=>{
 const r=loadRuntime(root);
 assert.equal(r.run('getMenuPosition()'),'left');
 assert.equal(r.run('document.documentElement.dataset.menuPosition'),'left');
 r.run('selectSaveSlot(1);start(0);closeModal();');
 const html=r.run('optionsView()');
 assert.match(html,/功能列位置/);
 assert.match(html,/data-menu-position-choice="left"[^>]*aria-pressed="true"/);
 assert.match(html,/data-menu-position-choice="top"[^>]*aria-pressed="false"/);
 assert.match(html,/data-menu-position-choice="bottom"[^>]*aria-pressed="false"/);

 assert.equal(r.run('setMenuPosition("invalid")'),false);
 assert.equal(r.run('getMenuPosition()'),'left');

 assert.equal(r.run('setMenuPosition("top")'),true);
 assert.equal(r.run('getMenuPosition()'),'top');
 assert.equal(r.run('document.documentElement.dataset.menuPosition'),'top');
 assert.equal(r.values.get('emberwild-menu-position'),'top');

 const reloaded=loadRuntime(root,'index.html',Object.fromEntries(r.values));
 assert.equal(reloaded.run('getMenuPosition()'),'top');
 assert.equal(reloaded.run('document.documentElement.dataset.menuPosition'),'top');

 assert.equal(reloaded.run('setMenuPosition("bottom")'),true);
 assert.equal(reloaded.run('document.documentElement.dataset.menuPosition'),'bottom');
 assert.match(reloaded.run('menuPositionOptionsView()'),/data-menu-position-choice="bottom"[^>]*aria-pressed="true"/);

 reloaded.dispatch('storage','window',{key:'emberwild-menu-position',newValue:'left'});
 assert.equal(reloaded.run('getMenuPosition()'),'left');
 assert.equal(reloaded.run('document.documentElement.dataset.menuPosition'),'left');

 assert.deepEqual(r.errors,[]);
 assert.deepEqual(reloaded.errors,[]);
});

test('responsive and options stylesheets define top and bottom menu bar layout rules',()=>{
 const responsive=fs.readFileSync(path.join(root,'css/responsive.css'),'utf8');
 const optionsCss=fs.readFileSync(path.join(root,'css/options.css'),'utf8');
 assert.match(responsive,/:root\[data-menu-position="top"\] #app>\.layout/);
 assert.match(responsive,/:root\[data-menu-position="bottom"\] #app>\.layout/);
 assert.match(responsive,/:root\[data-menu-position="top"\] #app>\.layout>aside\{grid-row:1!important/);
 assert.match(responsive,/:root\[data-menu-position="bottom"\] #app>\.layout>aside\{grid-row:2!important/);
 assert.match(optionsCss,/\.menu-position-choices/);
 assert.match(optionsCss,/\.menu-position-preview\.pos-top/);
 assert.match(optionsCss,/\.menu-position-preview\.pos-bottom/);
});
