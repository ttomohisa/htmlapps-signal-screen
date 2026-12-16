'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const evidence = path.resolve('test-results/mobile-label');
async function main() {
  fs.mkdirSync(evidence, { recursive: true });
  const browser = await chromium.launch();
  try {
    for (const language of ['ja', 'en']) for (const [width, height] of [[1360,900],[1280,568],[768,900],[760,780],[320,568],[393,852],[393,330],[393,252]]) {
      const context = await browser.newContext({ viewport: {width,height}, locale: language, reducedMotion:'reduce' });
      const page = await context.newPage();
      const errors=[], requests=[];
      const label=`${language}-${width}x${height}`;
      page.on('pageerror', e=>errors.push(e.message));
      page.on('console', m=>{if(m.type()==='error')errors.push(m.text());});
      page.on('request', r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
      try {
        await page.goto(pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href);
        await page.locator('#languageButton').waitFor();
        if(await page.locator('html').getAttribute('lang')!==language)await page.locator('#languageButton').click();
        const badge=page.locator('[data-i18n="localOnly"]');
        assert.equal(await badge.innerText(),language==='ja'?'完全ローカル処理':'Fully local processing');
        assert.equal(await badge.isVisible(), width > 760, label+': preserve existing mobile badge hiding');
        if(width > 760) assert.ok(await badge.evaluate(el=>{const r=el.getBoundingClientRect(),p=el.parentElement.getBoundingClientRect();return r.left>=p.left&&r.right<=p.right+1;}), label+': badge not clipped');
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+': page width');
        assert.equal(await page.locator('footer').count(),1,'Standard informational footer is added.');
        assert.equal(await page.locator('footer').isVisible(), width > 760, label+': footer hidden on smartphones');
        const config = JSON.parse(await page.locator('#app-config').textContent());
        assert.equal((await page.locator('header').innerText()).includes(config.version), false, label+': no header version');
        if (width > 760) {
          assert.equal((await page.locator('footer').innerText()).replace(/\s+/g,' ').trim(),'v'+config.version+' · MIT License GitHub',label+': footer text');
          assert.equal(await page.locator('footer a').getAttribute('href'), 'https://github.com/ttomohisa/htmlapps-signal-screen');
          assert.ok(await page.locator('#showButton').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight),label+': Show above the desktop fold');
        } else if (height>=568) {
          const arrow=await page.locator('.preset.arrow').first().boundingBox(),bar=await page.locator('.action-row').boundingBox();
          assert.ok(arrow.y+arrow.height<=bar.y,label+': phone actions do not cover arrows on arrival');
          if(width<=500) {
            const field=await page.locator(height>=852?'#flashField':'#messageInput').boundingBox();
            assert.ok(field.y+field.height<=bar.y,label+': initial controls above the fixed action');
          }
        }
        if(width<=760) {
          const preview=await page.locator('#preview').boundingBox(),bar=await page.locator('.action-row').boundingBox();
          assert.ok(preview.y+preview.height<=bar.y,label+': short screens keep the initial message above Show');
        }
        assert.equal(await page.locator('#flashWarning').isVisible(),false,label+': no flashing warning in steady mode');
        if(width!==393) await page.screenshot({path:path.join(evidence,label+'.png')});
        // Check real browser typography and focus/reading order in compact layouts.
        await page.locator('#messageInput').fill('ここです');
        const oneLine=await page.locator('#previewMessage').evaluate(el=>({
          whiteSpace:getComputedStyle(el).whiteSpace,
          fontSize:parseFloat(getComputedStyle(el).fontSize),
          width:el.clientWidth,scrollWidth:el.scrollWidth,
          withinWidth:el.scrollWidth<=el.clientWidth+1
        }));
        assert.equal(oneLine.whiteSpace,'nowrap',label+': short signals remain on one line '+JSON.stringify(oneLine));
        assert.ok(oneLine.fontSize>=34,label+': short signal remains legible '+JSON.stringify(oneLine));
        assert.equal(oneLine.withinWidth,true,label+': short text stays inside the preview');
        const presetFirst=await page.evaluate(()=>document.querySelector('#quickField').compareDocumentPosition(document.querySelector('#messageField'))&Node.DOCUMENT_POSITION_FOLLOWING);
        assert.ok(presetFirst,label+': presets precede freeform entry in DOM');
        if(width<=760)assert.equal(await page.locator('#mobileResetButton').isVisible(),true,label+': mobile reset is reachable');
        if(width<=760)assert.ok(await page.locator('#preview').evaluate(el=>el.clientHeight<=234),label+': mobile preview is compact');
        if(width<=760){
          const position=await page.locator('.action-row').evaluate(el=>{
            const initial=getComputedStyle(el).bottom;
            const original=Object.getOwnPropertyDescriptor(window,'visualViewport');
            let raised;
            try {
              Object.defineProperty(window,'visualViewport',{
                configurable:true,value:{height:innerHeight-144,offsetTop:0}
              });
              document.getElementById('messageInput').focus();
              window.dispatchEvent(new Event('resize'));
              raised=getComputedStyle(el).bottom;
              var during={innerWidth,innerHeight,viewportHeight:window.visualViewport.height,
                active:document.activeElement?.id,inlineBottom:el.style.bottom,
                customOffset:document.documentElement.style.getPropertyValue('--keyboard-offset'),
                media:matchMedia('(max-width:760px)').matches};
            } finally {
              if(original)Object.defineProperty(window,'visualViewport',original);
              else delete window.visualViewport;
              document.getElementById('messageInput').blur();
              window.dispatchEvent(new Event('resize'));
            }
            return {initial,raised,during,restored:getComputedStyle(el).bottom};
          });
          assert.equal(position.during.inlineBottom,'144px',label+': viewport event sets the keyboard-safe toolbar position '+JSON.stringify(position));
          assert.equal(position.during.customOffset,'144px',label+': keyboard offset is also reflected in the editor bottom padding');
          const intro=await page.locator('.intro p').evaluate(el=>({height:el.getBoundingClientRect().height,lineHeight:parseFloat(getComputedStyle(el).lineHeight)}));
          assert.ok(intro.height<=intro.lineHeight*1.3,label+': short introduction remains one line on mobile');
        }

        // Under reduced motion, a CSS transition must not interfere with synchronous fit measurement.
        await page.locator('#messageInput').fill('Gate A\nGate B\nGate C\nGate D');
        const fits = el => {
          const bounds=el.parentElement.getBoundingClientRect(), text=el.getBoundingClientRect();
          return parseFloat(getComputedStyle(el).fontSize)>=12 && text.top>=bounds.top-1 && text.bottom<=bounds.bottom+1 &&
            el.scrollWidth<=bounds.width+1 && el.scrollHeight<=bounds.height+1;
        };
        assert.ok(await page.locator('#previewMessage').evaluate(fits),label+': readable four-line preview');
        // Keep the exact viewport, even on a runner with a different native fullscreen size.
        await page.evaluate(()=>Object.defineProperty(document.documentElement,'requestFullscreen',{configurable:true,value:undefined}));
        await page.locator('#showButton').click();
        await page.locator('#stage.active').waitFor();
        await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
        assert.ok(await page.locator('#stageText').evaluate(fits),label+': readable four-line sign');
        assert.equal(await page.locator('footer').evaluate(el=>el.inert),true);
        const exit=await page.locator('#stageCloseButton').boundingBox();
        await page.mouse.click(width/2,height/2);
        await page.locator('#stageUi.hidden').waitFor({state:'attached'});
        await page.mouse.click(exit.x+exit.width/2,exit.y+exit.height/2);
        assert.equal(await page.locator('#stage').isVisible(),true,label+': hidden Close cannot dismiss the sign');
        assert.equal(await page.locator('#stageUi.hidden').count(),0,label+': tap reveals controls');
        await page.keyboard.press('Escape');
        assert.equal(await page.evaluate(()=>document.activeElement.id),'showButton');
        assert.equal(await page.locator('footer').evaluate(el=>el.inert),false);
        if(height>520){
          await page.locator('#messageInput').fill('Gate A');
          await page.locator('#saveSignalButton').click();
          assert.equal(await page.locator('.saved-item').count(),1,label+': saved signal shown');
          await page.locator('.saved-apply').click();
          assert.equal(await page.locator('#messageInput').inputValue(),'Gate A',label+': saved signal applies');
          await page.locator('.saved-remove').click();
          assert.equal(await page.locator('#removeSavedDialog').isVisible(),true,label+': removal asks for confirmation');
          await page.locator('#removeSavedDialog [data-i18n="cancel"]').click();
          assert.equal(await page.locator('.saved-item').count(),1,label+': cancel retains saved signal');
          await page.locator('#qrModeButton').click();
          await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{readText:async()=> 'https://example.test/local'}}));
          await page.locator('#pasteQrButton').click();
          assert.equal(await page.locator('#qrInput').inputValue(),'https://example.test/local',label+': QR paste uses local clipboard text');
          if(width<=760) {
            const qr=await page.locator('#qrPreviewWrap').boundingBox(),reset=await page.locator('#mobileResetButton').boundingBox();
            assert.ok(reset.y+reset.height<=qr.y || reset.x>=qr.x+qr.width,label+': reset does not cover QR quiet zone');
          }
          await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{readText:async()=>{throw Error('denied');}}}));
          await page.locator('#pasteQrButton').click();
          assert.equal(await page.locator('#qrInput').inputValue(),'https://example.test/local',label+': rejected clipboard read retains QR');
          await page.locator(width<=760?'#mobileResetButton':'#resetButton').click();
          assert.equal(await page.locator('#resetDialog').isVisible(),true,label+': reset works in both layouts');
          await page.locator('#resetConfirmButton').click();
          assert.equal(await page.locator('.saved-item').count(),0,label+': reset clears saved signals');
          assert.equal(await page.locator('#qrInput').inputValue(),'',label+': reset clears QR text');
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+': no horizontal overflow after interactions');
        }
        await page.locator('#helpButton').click();
        const body=page.locator('#helpDialog .dialog-body');
        await page.locator('[data-i18n="helpLimits"]').scrollIntoViewIfNeeded();
        const helpEnd = await page.locator('[data-i18n="helpLimits"]').evaluate(el=>{const r=el.getBoundingClientRect(),body=el.parentElement.getBoundingClientRect(),dialog=el.closest('dialog').getBoundingClientRect();return {top:r.top,bottom:r.bottom,clipTop:Math.max(0,body.top,dialog.top),clipBottom:Math.min(innerHeight,body.bottom,dialog.bottom)};});
        assert.ok(helpEnd.top>=helpEnd.clipTop-1&&helpEnd.bottom<=helpEnd.clipBottom+1,label+': final Help guidance reachable '+JSON.stringify(helpEnd));
        const about=page.locator('#helpDialog .dialog-body > details.build-details:last-child');
        await about.locator('summary').first().click();
        assert.equal(await about.locator('#buildVersion').innerText(),config.version);
        const manifest=JSON.parse(await page.locator('#build-manifest').textContent());
        assert.equal(await about.locator('#builtAt').innerText(),new Date(manifest.generatedAtUtc).toISOString().slice(0,16).replace('T',' ')+' UTC');
        assert.equal(await about.locator('#aboutTitle').innerText(),language==='ja'?'アプリ情報':'About this app');
        assert.equal(await page.locator('#helpDialog .dialog-close').getAttribute('aria-label'),language==='ja'?'閉じる':'Close');
        await about.locator('.license-details > summary').last().click();
        assert.match(await about.innerText(),/Kazuhiko Arase/);
        await body.evaluate(el=>{el.scrollTop=el.scrollHeight;});
        assert.ok(await body.evaluate(el=>el.scrollWidth<=el.clientWidth+1),label+': license text wraps');
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('#helpDialog').isVisible(),false);
        await page.locator('#helpButton').click();
        assert.equal(await about.evaluate(el=>el.open),false,label+': reopening Help starts collapsed');
        assert.equal(await body.evaluate(el=>el.scrollTop),0,label+': reopening Help starts at top');
        await page.locator('#helpDialog .dialog-close').click();
        assert.deepEqual(errors,[],label+': runtime errors');
        assert.deepEqual(requests,[],label+': external requests');
        console.log('PASS '+label);
      } catch(error) {
        await page.screenshot({path:path.join(evidence,'failure-'+label+'.png')}).catch(()=>{});
        throw error;
      } finally {await context.close();}
    }
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
