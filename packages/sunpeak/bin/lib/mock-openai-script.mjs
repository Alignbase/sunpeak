export const MOCK_OPENAI_RUNTIME_SCRIPT = [
  'window.openai={',
  'uploadFile:function(f){console.log("[Inspector] uploadFile:",f.name);',
  'return Promise.resolve({fileId:"sim_file_"+Date.now()})},',
  'getFileDownloadUrl:function(p){console.log("[Inspector] getFileDownloadUrl:",p.fileId);',
  'return Promise.resolve({downloadUrl:"https://inspector.local/files/"+p.fileId})},',
  'requestModal:function(p){console.log("[Inspector] requestModal:",JSON.stringify(p));',
  'return Promise.resolve()},',
  'requestCheckout:function(s){console.log("[Inspector] requestCheckout:",JSON.stringify(s));',
  'return Promise.resolve({id:"sim_order_"+Date.now(),checkout_session_id:s.id||"sim_session",status:"completed"})},',
  'requestClose:function(){console.log("[Inspector] requestClose")},',
  'requestDisplayMode:function(p){console.log("[Inspector] requestDisplayMode:",p.mode);',
  'return Promise.resolve()},',
  'sendFollowUpMessage:function(p){console.log("[Inspector] sendFollowUpMessage:",p.prompt)},',
  // Reject anything that isn\'t http(s). javascript:/data:/file: URLs in
  // window.open inherit the opener\'s origin in some browsers, which would
  // let an untrusted app run script in the inspector\'s origin. Open with
  // noopener so the popup cannot navigate this window via window.opener.
  'openExternal:function(p){console.log("[Inspector] openExternal:",p.href);try{var u=new URL(p.href);if(u.protocol!=="http:"&&u.protocol!=="https:"){console.warn("[Inspector] openExternal blocked non-http(s) URL:",p.href);return}window.open(p.href,"_blank","noopener,noreferrer")}catch(e){console.warn("[Inspector] openExternal blocked invalid URL:",p.href)}}',
  '};',
].join('');
