(function (cjs, an) {

var p; // shortcut to reference prototypes
var lib={};var ss={};var img={};
lib.ssMetadata = [
		{name:"BloonsPop_atlas_P_1", frames: [[0,871,767,776],[1528,0,414,534],[1528,536,414,534],[769,871,414,534],[1185,1072,414,534],[1601,1072,414,534],[0,0,1526,869]]},
		{name:"BloonsPop_atlas_NP_1", frames: [[0,0,1920,620]]}
];


(lib.AnMovieClip = function(){
	this.actionFrames = [];
	this.ignorePause = false;
	this.gotoAndPlay = function(positionOrLabel){
		cjs.MovieClip.prototype.gotoAndPlay.call(this,positionOrLabel);
	}
	this.play = function(){
		cjs.MovieClip.prototype.play.call(this);
	}
	this.gotoAndStop = function(positionOrLabel){
		cjs.MovieClip.prototype.gotoAndStop.call(this,positionOrLabel);
	}
	this.stop = function(){
		cjs.MovieClip.prototype.stop.call(this);
	}
}).prototype = p = new cjs.MovieClip();
// symbols:



(lib.BPopBg = function() {
	this.initialize(ss["BloonsPop_atlas_NP_1"]);
	this.gotoAndStop(0);
}).prototype = p = new cjs.Sprite();



(lib.BPopMainLogo = function() {
	this.initialize(ss["BloonsPop_atlas_P_1"]);
	this.gotoAndStop(0);
}).prototype = p = new cjs.Sprite();



(lib.Bpop_BloonBlue = function() {
	this.initialize(ss["BloonsPop_atlas_P_1"]);
	this.gotoAndStop(1);
}).prototype = p = new cjs.Sprite();



(lib.Bpop_BloonGreen = function() {
	this.initialize(ss["BloonsPop_atlas_P_1"]);
	this.gotoAndStop(2);
}).prototype = p = new cjs.Sprite();



(lib.Bpop_BloonPink = function() {
	this.initialize(ss["BloonsPop_atlas_P_1"]);
	this.gotoAndStop(3);
}).prototype = p = new cjs.Sprite();



(lib.Bpop_BloonRed = function() {
	this.initialize(ss["BloonsPop_atlas_P_1"]);
	this.gotoAndStop(4);
}).prototype = p = new cjs.Sprite();



(lib.Bpop_BloonYellow = function() {
	this.initialize(ss["BloonsPop_atlas_P_1"]);
	this.gotoAndStop(5);
}).prototype = p = new cjs.Sprite();



(lib.Bpop_Cloud = function() {
	this.initialize(ss["BloonsPop_atlas_P_1"]);
	this.gotoAndStop(6);
}).prototype = p = new cjs.Sprite();
// helper functions:

function mc_symbol_clone() {
	var clone = this._cloneProps(new this.constructor(this.mode, this.startPosition, this.loop, this.reversed));
	clone.gotoAndStop(this.currentFrame);
	clone.paused = this.paused;
	clone.framerate = this.framerate;
	return clone;
}

function getMCSymbolPrototype(symbol, nominalBounds, frameBounds) {
	var prototype = cjs.extend(symbol, cjs.MovieClip);
	prototype.clone = mc_symbol_clone;
	prototype.nominalBounds = nominalBounds;
	prototype.frameBounds = frameBounds;
	return prototype;
	}


(lib.YellowBloon = function(mode,startPosition,loop,reversed) {
if (loop == null) { loop = true; }
if (reversed == null) { reversed = false; }
	var props = new Object();
	props.mode = mode;
	props.startPosition = startPosition;
	props.labels = {};
	props.loop = loop;
	props.reversed = reversed;
	cjs.MovieClip.apply(this,[props]);

	// Layer_1
	this.instance = new lib.Bpop_BloonYellow();
	this.instance.setTransform(0,0,0.2957,0.2957);

	this.timeline.addTween(cjs.Tween.get(this.instance).wait(1));

	this._renderFirstFrame();

}).prototype = getMCSymbolPrototype(lib.YellowBloon, new cjs.Rectangle(0,0,122.4,157.9), null);


(lib.RedBloon = function(mode,startPosition,loop,reversed) {
if (loop == null) { loop = true; }
if (reversed == null) { reversed = false; }
	var props = new Object();
	props.mode = mode;
	props.startPosition = startPosition;
	props.labels = {};
	props.loop = loop;
	props.reversed = reversed;
	cjs.MovieClip.apply(this,[props]);

	// Layer_1
	this.instance = new lib.Bpop_BloonRed();
	this.instance.setTransform(0,0,0.3383,0.3383);

	this.timeline.addTween(cjs.Tween.get(this.instance).wait(1));

	this._renderFirstFrame();

}).prototype = getMCSymbolPrototype(lib.RedBloon, new cjs.Rectangle(0,0,140.1,180.7), null);


(lib.PopLogo = function(mode,startPosition,loop,reversed) {
if (loop == null) { loop = true; }
if (reversed == null) { reversed = false; }
	var props = new Object();
	props.mode = mode;
	props.startPosition = startPosition;
	props.labels = {};
	props.loop = loop;
	props.reversed = reversed;
	cjs.MovieClip.apply(this,[props]);

	// Layer_1
	this.instance = new lib.BPopMainLogo();
	this.instance.setTransform(50,51,0.8694,0.8694);

	this.timeline.addTween(cjs.Tween.get(this.instance).wait(1));

	this._renderFirstFrame();

}).prototype = getMCSymbolPrototype(lib.PopLogo, new cjs.Rectangle(50,51,666.9,674.7), null);


(lib.PinkBloon = function(mode,startPosition,loop,reversed) {
if (loop == null) { loop = true; }
if (reversed == null) { reversed = false; }
	var props = new Object();
	props.mode = mode;
	props.startPosition = startPosition;
	props.labels = {};
	props.loop = loop;
	props.reversed = reversed;
	cjs.MovieClip.apply(this,[props]);

	// Layer_1
	this.instance = new lib.Bpop_BloonPink();
	this.instance.setTransform(0,0,0.2969,0.2969);

	this.timeline.addTween(cjs.Tween.get(this.instance).wait(1));

	this._renderFirstFrame();

}).prototype = getMCSymbolPrototype(lib.PinkBloon, new cjs.Rectangle(0,0,122.9,158.5), null);


(lib.GreenBloon = function(mode,startPosition,loop,reversed) {
if (loop == null) { loop = true; }
if (reversed == null) { reversed = false; }
	var props = new Object();
	props.mode = mode;
	props.startPosition = startPosition;
	props.labels = {};
	props.loop = loop;
	props.reversed = reversed;
	cjs.MovieClip.apply(this,[props]);

	// Layer_1
	this.instance = new lib.Bpop_BloonGreen();
	this.instance.setTransform(0,0,0.2659,0.2659);

	this.timeline.addTween(cjs.Tween.get(this.instance).wait(1));

	this._renderFirstFrame();

}).prototype = getMCSymbolPrototype(lib.GreenBloon, new cjs.Rectangle(0,0,110.1,142), null);


(lib.CSbg1 = function(mode,startPosition,loop,reversed) {
if (loop == null) { loop = true; }
if (reversed == null) { reversed = false; }
	var props = new Object();
	props.mode = mode;
	props.startPosition = startPosition;
	props.labels = {};
	props.loop = loop;
	props.reversed = reversed;
	cjs.MovieClip.apply(this,[props]);

	// Layer_1
	this.instance = new lib.BPopBg();

	this.timeline.addTween(cjs.Tween.get(this.instance).wait(1));

	this._renderFirstFrame();

}).prototype = getMCSymbolPrototype(lib.CSbg1, new cjs.Rectangle(0,0,1920,620), null);


(lib.Cloud = function(mode,startPosition,loop,reversed) {
if (loop == null) { loop = true; }
if (reversed == null) { reversed = false; }
	var props = new Object();
	props.mode = mode;
	props.startPosition = startPosition;
	props.labels = {};
	props.loop = loop;
	props.reversed = reversed;
	cjs.MovieClip.apply(this,[props]);

	// Layer_1
	this.instance = new lib.Bpop_Cloud();

	this.timeline.addTween(cjs.Tween.get(this.instance).wait(1));

	this._renderFirstFrame();

}).prototype = getMCSymbolPrototype(lib.Cloud, new cjs.Rectangle(0,0,1526,869), null);


(lib.BlueBloon = function(mode,startPosition,loop,reversed) {
if (loop == null) { loop = true; }
if (reversed == null) { reversed = false; }
	var props = new Object();
	props.mode = mode;
	props.startPosition = startPosition;
	props.labels = {};
	props.loop = loop;
	props.reversed = reversed;
	cjs.MovieClip.apply(this,[props]);

	// Layer_1
	this.instance = new lib.Bpop_BloonBlue();
	this.instance.setTransform(0,0,0.418,0.418);

	this.timeline.addTween(cjs.Tween.get(this.instance).wait(1));

	this._renderFirstFrame();

}).prototype = getMCSymbolPrototype(lib.BlueBloon, new cjs.Rectangle(0,0,173.1,223.3), null);


// stage content:
(lib.BloonsPop = function(mode,startPosition,loop,reversed) {
if (loop == null) { loop = false; }
if (reversed == null) { reversed = false; }
	var props = new Object();
	props.mode = mode;
	props.startPosition = startPosition;
	props.labels = {};
	props.loop = loop;
	props.reversed = reversed;
	cjs.MovieClip.apply(this,[props]);

	// logo
	this.instance = new lib.PopLogo();
	this.instance.setTransform(780.3,-329.95,2.463,2.463,0,0,0,320.1,180);
	this.instance.alpha = 0;
	this.instance._off = true;

	this.timeline.addTween(cjs.Tween.get(this.instance).wait(36).to({_off:false},0).wait(1).to({regX:383.4,regY:388.3,scaleX:2.4439,scaleY:2.4439,x:936.15,y:184.4,alpha:0.1781},0).wait(1).to({scaleX:2.4191,scaleY:2.4191,x:936,y:186.1,alpha:0.4104},0).wait(1).to({scaleX:2.3898,scaleY:2.3898,x:935.9,y:188.1,alpha:0.6853},0).wait(1).to({regX:320.1,regY:180,scaleX:2.3562,scaleY:2.3562,x:786.6,y:-300.4,alpha:1},0).wait(1).to({regX:383.4,regY:388.3,scaleX:2.2804,scaleY:2.2804,x:935.45,y:195.7},0).wait(1).to({scaleX:2.1962,scaleY:2.1962,x:935.15,y:201.55},0).wait(1).to({scaleX:2.1031,scaleY:2.1031,x:934.85,y:208.05},0).wait(1).to({scaleX:2.0009,scaleY:2.0009,x:934.45,y:215.15},0).wait(1).to({scaleX:1.8891,scaleY:1.8891,x:934.05,y:222.9},0).wait(1).to({scaleX:1.7669,scaleY:1.7669,x:933.6,y:231.4},0).wait(1).to({scaleX:1.6336,scaleY:1.6336,x:933.15,y:240.7},0).wait(1).to({scaleX:1.4881,scaleY:1.4881,x:932.65,y:250.8},0).wait(1).to({scaleX:1.3294,scaleY:1.3294,x:932.1,y:261.85},0).wait(1).to({scaleX:1.1559,scaleY:1.1559,x:931.45,y:273.9},0).wait(1).to({scaleX:0.9657,scaleY:0.9657,x:930.75,y:287.15},0).wait(1).to({scaleX:0.7567,scaleY:0.7567,x:930,y:301.6},0).wait(1).to({scaleX:0.877,scaleY:0.877,x:930.45,y:293.3},0).wait(1).to({scaleX:1.0108,scaleY:1.0108,x:930.95,y:284},0).wait(1).to({scaleX:1.1545,scaleY:1.1545,x:931.45,y:274},0).wait(1).to({scaleX:1.2988,scaleY:1.2988,x:931.95,y:263.95},0).wait(1).to({scaleX:1.4271,scaleY:1.4271,x:932.4,y:255.05},0).wait(1).to({scaleX:1.5206,scaleY:1.5206,x:932.75,y:248.55},0).wait(1).to({scaleX:1.5678,scaleY:1.5678,x:932.9,y:245.25},0).wait(1).to({scaleX:1.5696,scaleY:1.5696,x:932.95,y:245.15},0).wait(1).to({scaleX:1.5335,scaleY:1.5335,x:932.75,y:247.65},0).wait(1).to({scaleX:1.4679,scaleY:1.4679,x:932.55,y:252.2},0).wait(1).to({scaleX:1.3803,scaleY:1.3803,x:932.25,y:258.3},0).wait(1).to({scaleX:1.2761,scaleY:1.2761,x:931.9,y:265.55},0).wait(1).to({scaleX:1.1591,scaleY:1.1591,x:931.45,y:273.65},0).wait(1).to({scaleX:1.0322,scaleY:1.0322,x:931,y:282.5},0).wait(1).to({scaleX:0.8975,scaleY:0.8975,x:930.5,y:291.85},0).wait(1).to({scaleX:0.7567,scaleY:0.7567,x:930,y:301.6},0).wait(1).to({scaleX:0.8202,scaleY:0.8202,x:930.25,y:297.2},0).wait(1).to({scaleX:0.8806,scaleY:0.8806,x:930.45,y:293.05},0).wait(1).to({scaleX:0.9208,scaleY:0.9208,x:930.6,y:290.25},0).wait(1).to({scaleX:0.9243,scaleY:0.9243,y:290},0).wait(1).to({scaleX:0.8983,scaleY:0.8983,x:930.55,y:291.8},0).wait(1).to({scaleX:0.857,scaleY:0.857,x:930.35,y:294.65},0).wait(1).to({scaleX:0.8085,scaleY:0.8085,x:930.2,y:298.05},0).wait(1).to({scaleX:0.7567,scaleY:0.7567,x:930,y:301.6},0).wait(1).to({scaleX:0.7902,scaleY:0.7902,x:930.1,y:299.3},0).wait(1).to({scaleX:0.8038,scaleY:0.8038,x:930.15,y:298.35},0).wait(1).to({scaleX:0.7848,scaleY:0.7848,x:930.1,y:299.7},0).wait(1).to({regX:320.1,regY:179.8,scaleX:0.7567,scaleY:0.7567,x:882.1,y:143.95},0).wait(521));

	// Green_2
	this.instance_1 = new lib.GreenBloon();
	this.instance_1.setTransform(1582.9,495.6,0.8946,0.8946,-14.9983,0,0,55.1,71.1);
	this.instance_1.alpha = 0;

	this.timeline.addTween(cjs.Tween.get(this.instance_1).to({y:115.6,alpha:1},146,cjs.Ease.cubicOut).wait(455));

	// Green_1
	this.instance_2 = new lib.GreenBloon();
	this.instance_2.setTransform(663.05,463.95,0.6775,0.6775,-15.8951,0,0,55.1,71.4);
	this.instance_2.alpha = 0;
	this.instance_2._off = true;

	this.timeline.addTween(cjs.Tween.get(this.instance_2).wait(13).to({_off:false},0).to({y:83.95,alpha:1},91,cjs.Ease.cubicOut).wait(497));

	// Blue_2
	this.instance_3 = new lib.BlueBloon();
	this.instance_3.setTransform(1323.3,545.85,0.5424,0.5424,-12.94,0,0,86.6,111.7);
	this.instance_3.alpha = 0;
	this.instance_3._off = true;

	this.timeline.addTween(cjs.Tween.get(this.instance_3).wait(27).to({_off:false},0).to({y:165.85,alpha:1},116,cjs.Ease.cubicOut).wait(458));

	// Blue_1
	this.instance_4 = new lib.BlueBloon();
	this.instance_4.setTransform(100.55,683.7,0.73,0.73,-14.9988,0,0,86.5,111.7);
	this.instance_4.alpha = 0;
	this.instance_4._off = true;

	this.timeline.addTween(cjs.Tween.get(this.instance_4).wait(13).to({_off:false},0).to({y:303.7,alpha:1},79,cjs.Ease.cubicOut).wait(509));

	// Pink_2
	this.instance_5 = new lib.PinkBloon();
	this.instance_5.setTransform(1265.05,911.6,0.6494,0.6494,14.9982,0,0,61.6,79.4);
	this.instance_5.alpha = 0;

	this.timeline.addTween(cjs.Tween.get(this.instance_5).to({y:531.6,alpha:1},129,cjs.Ease.cubicOut).wait(472));

	// Pink_1
	this.instance_6 = new lib.PinkBloon();
	this.instance_6.setTransform(285.7,543.85,0.8195,0.8195,14.9978,0,0,61.8,79.3);
	this.instance_6.alpha = 0;
	this.instance_6._off = true;

	this.timeline.addTween(cjs.Tween.get(this.instance_6).wait(27).to({_off:false},0).to({y:163.85,alpha:1},135,cjs.Ease.cubicOut).wait(439));

	// Yellow_2
	this.instance_7 = new lib.YellowBloon();
	this.instance_7.setTransform(1467.45,792.35,0.9565,0.9565,15.9391,0,0,61.4,79.2);
	this.instance_7.alpha = 0;
	this.instance_7._off = true;

	this.timeline.addTween(cjs.Tween.get(this.instance_7).wait(13).to({_off:false},0).to({y:412.35,alpha:1},82,cjs.Ease.cubicOut).wait(506));

	// Yellow_1
	this.instance_8 = new lib.YellowBloon();
	this.instance_8.setTransform(505.4,783.55,0.7263,0.7263,12.7019,0,0,61.2,79);
	this.instance_8.alpha = 0;

	this.timeline.addTween(cjs.Tween.get(this.instance_8).to({y:403.55,alpha:1},83,cjs.Ease.cubicOut).wait(518));

	// Red2
	this.instance_9 = new lib.RedBloon();
	this.instance_9.setTransform(1833.5,815.1,1,1,0,0,0,70,90.3);
	this.instance_9.alpha = 0;
	this.instance_9._off = true;

	this.timeline.addTween(cjs.Tween.get(this.instance_9).wait(13).to({_off:false},0).to({y:435.1,alpha:1},130,cjs.Ease.cubicOut).wait(458));

	// Red1
	this.instance_10 = new lib.RedBloon();
	this.instance_10.setTransform(299,687.3,1,1,0,0,0,70,90.3);
	this.instance_10.alpha = 0;
	this.instance_10._off = true;

	this.timeline.addTween(cjs.Tween.get(this.instance_10).wait(27).to({_off:false},0).to({y:495.3,alpha:1},87,cjs.Ease.cubicOut).wait(487));

	// Layer_2
	this.instance_11 = new lib.Cloud();
	this.instance_11.setTransform(596.1,338.15,1,1,0,0,180,763,434.5);

	this.timeline.addTween(cjs.Tween.get(this.instance_11).to({regX:762.9,regY:434.4,scaleX:1.7288,scaleY:1.7288,x:-299.95,y:498},60,cjs.Ease.cubicOut).wait(541));

	// Layer_1
	this.instance_12 = new lib.Cloud();
	this.instance_12.setTransform(1627.95,396.45,1,1,0,0,0,763,434.5);

	this.timeline.addTween(cjs.Tween.get(this.instance_12).to({scaleX:1.4144,scaleY:1.4144,x:2184.1,y:436.5},60,cjs.Ease.cubicOut).wait(541));

	// Foreground2
	this.instance_13 = new lib.CSbg1();
	this.instance_13.setTransform(954.5,582.5,1.1025,1.1025,0,0,0,960,590.4);

	this.timeline.addTween(cjs.Tween.get(this.instance_13).to({regY:590.5,scaleX:1,scaleY:1,x:954.45},600,cjs.Ease.none).wait(1));

	this._renderFirstFrame();

}).prototype = p = new lib.AnMovieClip();
p.nominalBounds = new cjs.Rectangle(-659.2,-347.7,3922.5,1597.1000000000001);
// library properties:
lib.properties = {
	id: 'BE2EDB330F0142B7B4286CBC5032CEEC',
	width: 1920,
	height: 600,
	fps: 60,
	color: "#000000",
	opacity: 1.00,
	manifest: [
		{src:"/offline/under-50-mb/bloons-tower-defense-3/_ext/cdn.nkstatic.com/iframe-slides/images/BloonsPop_atlas_P_1.png", id:"BloonsPop_atlas_P_1"},
		{src:"/offline/under-50-mb/bloons-tower-defense-3/_ext/cdn.nkstatic.com/iframe-slides/images/BloonsPop_atlas_NP_1.jpg", id:"BloonsPop_atlas_NP_1"}
	],
	preloads: []
};



// bootstrap callback support:

(lib.Stage = function(canvas) {
	createjs.Stage.call(this, canvas);
}).prototype = p = new createjs.Stage();

p.setAutoPlay = function(autoPlay) {
	this.tickEnabled = autoPlay;
}
p.play = function() { this.tickEnabled = true; this.getChildAt(0).gotoAndPlay(this.getTimelinePosition()) }
p.stop = function(ms) { if(ms) this.seek(ms); this.tickEnabled = false; }
p.seek = function(ms) { this.tickEnabled = true; this.getChildAt(0).gotoAndStop(lib.properties.fps * ms / 1000); }
p.getDuration = function() { return this.getChildAt(0).totalFrames / lib.properties.fps * 1000; }

p.getTimelinePosition = function() { return this.getChildAt(0).currentFrame / lib.properties.fps * 1000; }

an.bootcompsLoaded = an.bootcompsLoaded || [];
if(!an.bootstrapListeners) {
	an.bootstrapListeners=[];
}

an.bootstrapCallback=function(fnCallback) {
	an.bootstrapListeners.push(fnCallback);
	if(an.bootcompsLoaded.length > 0) {
		for(var i=0; i<an.bootcompsLoaded.length; ++i) {
			fnCallback(an.bootcompsLoaded[i]);
		}
	}
};

an.compositions = an.compositions || {};
an.compositions['BE2EDB330F0142B7B4286CBC5032CEEC'] = {
	getStage: function() { return exportRoot.stage; },
	getLibrary: function() { return lib; },
	getSpriteSheet: function() { return ss; },
	getImages: function() { return img; }
};

an.compositionLoaded = function(id) {
	an.bootcompsLoaded.push(id);
	for(var j=0; j<an.bootstrapListeners.length; j++) {
		an.bootstrapListeners[j](id);
	}
}

an.getComposition = function(id) {
	return an.compositions[id];
}


an.makeResponsive = function(isResp, respDim, isScale, scaleType, domContainers) {		
	var lastW, lastH, lastS=1;		
	window.addEventListener('resize', resizeCanvas);		
	resizeCanvas();		
	function resizeCanvas() {			
		var w = lib.properties.width, h = lib.properties.height;			
		var iw = window.innerWidth, ih=window.innerHeight;			
		var pRatio = window.devicePixelRatio || 1, xRatio=iw/w, yRatio=ih/h, sRatio=1;			
		if(isResp) {                
			if((respDim=='width'&&lastW==iw) || (respDim=='height'&&lastH==ih)) {                    
				sRatio = lastS;                
			}				
			else if(!isScale) {					
				if(iw<w || ih<h)						
					sRatio = Math.min(xRatio, yRatio);				
			}				
			else if(scaleType==1) {					
				sRatio = Math.min(xRatio, yRatio);				
			}				
			else if(scaleType==2) {					
				sRatio = Math.max(xRatio, yRatio);				
			}			
		}
		domContainers[0].width = w * pRatio * sRatio;			
		domContainers[0].height = h * pRatio * sRatio;
		domContainers.forEach(function(container) {				
			container.style.width = w * sRatio + 'px';				
			container.style.height = h * sRatio + 'px';			
		});
		stage.scaleX = pRatio*sRatio;			
		stage.scaleY = pRatio*sRatio;
		lastW = iw; lastH = ih; lastS = sRatio;            
		stage.tickOnUpdate = false;            
		stage.update();            
		stage.tickOnUpdate = true;		
	}
}
an.handleSoundStreamOnTick = function(event) {
	if(!event.paused){
		var stageChild = stage.getChildAt(0);
		if(!stageChild.paused || stageChild.ignorePause){
			stageChild.syncStreamSounds();
		}
	}
}
an.handleFilterCache = function(event) {
	if(!event.paused){
		var target = event.target;
		if(target){
			if(target.filterCacheList){
				for(var index = 0; index < target.filterCacheList.length ; index++){
					var cacheInst = target.filterCacheList[index];
					if((cacheInst.startFrame <= target.currentFrame) && (target.currentFrame <= cacheInst.endFrame)){
						cacheInst.instance.cache(cacheInst.x, cacheInst.y, cacheInst.w, cacheInst.h);
					}
				}
			}
		}
	}
}


})(createjs = createjs||{}, AdobeAn = AdobeAn||{});
var createjs, AdobeAn;