


const scriptsInEvents = {

	async MSave_Event3_Act1(runtime, localVars)
	{
		const saveData = {}
		const saveDataGlobals = runtime.objects.SaveDataGlobals.getAllInstances();
		const sdk_runtime = globalThis.c3_runtimeInterface && globalThis.c3_runtimeInterface._localRuntime? globalThis.c3_runtimeInterface._localRuntime : globalThis.skymenExexJSOnDomRuntimeSide._runtime;
		
		saveDataGlobals.forEach(saveDataGlobal => {
			const uid = saveDataGlobal.uid;
			const sdkInst = sdk_runtime.GetInstanceByUID(uid);
			const save = sdkInst.SaveToJson();
			saveData[sdkInst._objectType._name] = save;
		})
		
		localVars.data = JSON.stringify({version: localVars.M_Save_Version, globals: saveData}, null, 2);
	},

	async MSave_Event5_Act1(runtime, localVars)
	{
		//localVars.useOwnSave = WebSdkWrapperBridge.hasOwnSave()
	},

	async MSave_Event6_Act1(runtime, localVars)
	{
		WebSdkWrapperBridge.currentSdk.implementation.save.set("save", localVars.data);
	},

	async MSave_Event9_Act1(runtime, localVars)
	{
		try {
			let saveData = JSON.parse(localVars.data);
			const version = saveData.version;
			if (version !== localVars.M_Save_Version) {
				saveData = globalThis.handleVersionTransition(saveData);
			}
			const saveDataGlobals = runtime.objects.SaveDataGlobals.getAllInstances();
			const sdk_runtime = globalThis.c3_runtimeInterface && globalThis.c3_runtimeInterface._localRuntime? globalThis.c3_runtimeInterface._localRuntime : globalThis.skymenExexJSOnDomRuntimeSide._runtime;
			
			saveDataGlobals.forEach(saveDataGlobal => {
				const uid = saveDataGlobal.uid;
				const sdkInst = sdk_runtime.GetInstanceByUID(uid);
				if (saveData.globals[sdkInst._objectType._name]) sdkInst.LoadFromJson(saveData.globals[sdkInst._objectType._name]);
			})
		} catch(e) {
			console.error("invalid save data", localVars.data);
		}
	},

	async MSave_Event12_Act1(runtime, localVars)
	{
		//localVars.useOwnSave = globalThis.WebSdkWrapperBridge.hasOwnSave()
	},

	async MSave_Event13_Act1(runtime, localVars)
	{
		let data = await WebSdkWrapperBridge.currentSdk.implementation.save.get("save");
		runtime.callFunction("M_Save_ActuallyLoadData", data);
	},

	async MAudio_Event19_Act1(runtime, localVars)
	{
		let rand = Math.random() * localVars.rand * 2 + (1- localVars.rand)
		let boost = runtime.globalVars.G_Audio_Boost;
		
		runtime.setReturnValue((20/Math.log(10)) * Math.log((Math.pow(10, localVars.base/20) + boost) * rand));
	},

	async MMonetisation_Event5_Act1(runtime, localVars)
	{
		localVars.enabled = globalThis.WebSdkWrapperBridge.enabled
	},

	async MMonetisation_Event9_Act1(runtime, localVars)
	{
		localVars.hasAdblocks = globalThis.WebSdkWrapperBridge.hasAdblock()
	},

	async MMonetisation_Event13_Act1(runtime, localVars)
	{
		localVars.hasAds = globalThis.WebSdkWrapperBridge.hasAds()
	},

	async MMonetisation_Event16_Act1(runtime, localVars)
	{
		runtime.setReturnValue(globalThis.WebSdkWrapperBridge.currentSdk.name);
	},

	async MMonetisation_Event20_Act1(runtime, localVars)
	{
		const signal = localVars.signal;
		globalThis.WebSdkWrapperBridge.rewarded(localVars.handleGameplayStart).then(result => {
			runtime.globalVars.M_Monetisation_AdSuccess = !!result;
			runtime.callFunction("M_Monetisation_Signal", signal)
		})
		globalThis.WebSdkWrapperBridge.dispatch("adStarted");
	},

	async MMonetisation_Event23_Act1(runtime, localVars)
	{
		const signal = localVars.signal;
		globalThis.WebSdkWrapperBridge.interstitial(localVars.handleGameplayStart).then(result => {
			runtime.globalVars.M_Monetisation_AdSuccess = !!result;
			runtime.callFunction("M_Monetisation_Signal", signal)
		})
		globalThis.WebSdkWrapperBridge.dispatch("adStarted");
	},

	async MMonetisation_Event25_Act2(runtime, localVars)
	{
		const config = JSON.parse(localVars.config);
		localVars.name = config['platform']
		
		if (config['extraData'][localVars.name]) {
			const data = config['extraData'][localVars.name]['data'];
			let debugData = config['extraData'][localVars.name]['debugData'];
		
			if (debugData === undefined) debugData = data
		
			localVars.data = JSON.stringify(data);
			localVars.debugData = JSON.stringify(debugData);
		}
	},

	async MMonetisation_Event26_Act1(runtime, localVars)
	{
		const signal = localVars.signal;
		globalThis.WebSdkWrapperBridge.init(localVars.name, true, JSON.parse(localVars.debugData)).then(() => {
			runtime.callFunction("M_Monetisation_Signal", signal)
		})
	},

	async MMonetisation_Event27_Act1(runtime, localVars)
	{
		const signal = localVars.signal;
		globalThis.WebSdkWrapperBridge.init(localVars.name, false, JSON.parse(localVars.data)).then(() => {
			runtime.callFunction("M_Monetisation_Signal", signal)
		})
	},

	async MMonetisation_Event28_Act1(runtime, localVars)
	{
		globalThis.WebSdkWrapperBridge.banner(JSON.parse(localVars.data))
	},

	async MMonetisation_Event30_Act1(runtime, localVars)
	{
		globalThis.WebSdkWrapperBridge.happyTime(localVars.scale)
	},

	async MMonetisation_Event31_Act1(runtime, localVars)
	{
		globalThis.WebSdkWrapperBridge.gameplayStart()
	},

	async MMonetisation_Event32_Act1(runtime, localVars)
	{
		globalThis.WebSdkWrapperBridge.gameplayStop()
	},

	async MMonetisation_Event33_Act1(runtime, localVars)
	{
		globalThis.WebSdkWrapperBridge.loadingStart()
	},

	async MMonetisation_Event34_Act1(runtime, localVars)
	{
		globalThis.WebSdkWrapperBridge.loadingEnd()
	},

	async MMonetisation_Event35_Act1(runtime, localVars)
	{
		globalThis.WebSdkWrapperBridge.loadingProgress(localVars.progress)
	},

	async MMonetisation_Event36_Act1(runtime, localVars)
	{
		globalThis.WebSdkWrapperBridge.levelStart(localVars.level)
	},

	async MMonetisation_Event37_Act1(runtime, localVars)
	{
		globalThis.WebSdkWrapperBridge.replayLevel(localVars.level)
	},

	async MMonetisation_Event38_Act1(runtime, localVars)
	{
		globalThis.WebSdkWrapperBridge.score(localVars.score)
	},

	async Ev_game_Event214_Act1(runtime, localVars)
	{
		runtime.setReturnValue(new globalThis.FastBigInt(Math.round(localVars.numberToConvert)).toString())
	}

};

self.C3.ScriptsInEvents = scriptsInEvents;

