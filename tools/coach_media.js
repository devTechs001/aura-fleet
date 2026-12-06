/* Local, opt-in shared video source for the passenger monitor circuit.
 * No uploads, trackers, credentials or fake streaming service. */
(function(root){
 'use strict';
 function create(THREE,media,video,status){
  let objectURL=null,texture=null,source='',disposed=false;
  video.playsInline=true;video.preload='metadata';video.muted=true;
  const say=text=>{status.textContent=text;};
  function clear(){
   video.pause();media.sourceVideo(null);video.removeAttribute('src');video.load();
   if(texture){texture.dispose();texture=null;}if(objectURL){URL.revokeObjectURL(objectURL);objectURL=null;}source='';
  }
  function load(value,isFile=false){
   if(disposed)return false;
   let url;
   try{
    if(isFile){if(!value||!value.size)throw Error('Choose a non-empty video file.');}
    else{url=new URL(value,location.href);if(!value.trim()||!['https:','http:'].includes(url.protocol)||url.username||url.password)throw Error('Use a direct HTTP(S) video URL without credentials.');if(location.protocol==='https:'&&url.protocol!=='https:')throw Error('Use HTTPS on this secure page.');}
    clear();if(isFile){objectURL=URL.createObjectURL(value);video.removeAttribute('crossorigin');video.src=objectURL;source=value.name;}else{video.crossOrigin='anonymous';video.src=url.href;source='URL source';}
    texture=new THREE.VideoTexture(video);texture.encoding=THREE.sRGBEncoding;texture.minFilter=THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;texture.generateMipmaps=false;media.sourceVideo(texture);
    video.load();say(source+' loaded. Press Play; audio is muted until you enable it.');return true;
   }catch(error){say(error.message);return false;}
  }
  async function play(){
   if(!source){say('Choose a local file or load a direct video URL first.');return false;}
   try{await video.play();say('Playing '+source+' / all passenger TVs synchronized');return true;}catch(error){say('Playback unavailable: '+error.message+'. Try a browser-supported MP4 or WebM file.');return false;}
  }
  const onError=()=>{if(source)say('Video could not be decoded or fetched. Use a direct MP4/WebM URL with CORS enabled, or a local file. Embed/watch-page URLs are not video sources.');};
  const onEnded=()=>say('Video ended. Press Play to replay or choose another source.');
  video.addEventListener('error',onError);video.addEventListener('ended',onEnded);
  return {load,play,pause(){video.pause();},clear(){clear();say('Built-in programme restored.');},sync(state,active){video.volume=state.volume;video.muted=state.mute||!video.dataset.audioEnabled;if(!active||!state.screens||document.hidden)video.pause();},dispose(){clear();disposed=true;video.removeEventListener('error',onError);video.removeEventListener('ended',onEnded);},get texture(){return texture;},get source(){return source;}};
 }
 root.AuraCoachMedia={create};
})(typeof window!=='undefined'?window:globalThis);
