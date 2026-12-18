let my = {}


/* jshint -W064 */ // "Missing 'new' prefix when invoking a constructor. (W064)" because of garbochess capitals

// TODO: different board colors ?


my.allMoves = []
my.analyzing = false

my.moveN = 1

function init() {
  let version = '0.84'
  my.sttTime = performance.now()

  my.bdSize = 8
  my.bdLblQ = true

  let szWd = (window.innerWidth - 30) / my.bdSize
  let szHt = (window.innerHeight - 100) / my.bdSize
  my.pcWd = Math.min(60, szWd, szHt)
  //console.log('szWd, szHt', window.innerWidth, window.innerHeight,szWd, szHt,my.pcWd)

  my.tileSz = my.pcWd

  my.bdWd = my.pcWd * my.bdSize
  my.bdHt = my.bdWd

  my.rotQ = false 

  my.players = [
    { name: 'White', clr: 'white', typ: 0, time: 'endless', style: 'drop-shadow(2px 2px 5px #88f) drop-shadow(-2px -2px 5px #88f)' },
    { name: 'Black', clr: 'black', typ: 1, time: 'endless', style: 'drop-shadow(2px 2px 5px #f88) drop-shadow(-2px -2px 5px #f88)' },
  ]
  my.playerNum = 0

  //my.playerTypes = ['Human', 'Human (Remote)', 'Computer (Beginner)', 'Computer (Medium)', 'Computer (Challenging)', 'Computer (Hard)'];
  my.playerTypes = [
    { name: 'Human', aiQ: false, sockQ: false },
    { name: 'Computer (Beginner)', aiQ: true, aiLevel: 1, timeMax: 3000, sockQ: false },
    { name: 'Computer (Novice)', aiQ: true, aiLevel: 2, sockQ: false },
    { name: 'Computer (Skilled)', aiQ: true, aiLevel: 3, sockQ: false },
    { name: 'Computer (Hard)', aiQ: true, aiLevel: 4, sockQ: false },
    { name: 'Computer (Ruthless)', aiQ: true, aiLevel: 5, sockQ: false },
  ]
  for (let i = 0; i < my.playerTypes.length; i++) my.playerTypes[i].descr = my.playerTypes[i].name 


  my.imgSets = [
    { name: 'Standard', prefix: 'std', ext: '.png' },
    { name: 'Maya', prefix: 'maya', ext: '.svg' },
    { name: 'Leipzig', prefix: 'lpz', ext: '.svg' },
    { name: 'Merida', prefix: 'mer', ext: '.svg' },
    //    { name: 'Rod', prefix: 'rp', ext: '.svg' }
  ]
  for (let i = 0; i < my.imgSets.length; i++) my.imgSets[i].descr = my.imgSets[i].name 
  my.imgSetN = 0

  my.times = [
    { name: 'Endless', mm: 60 },
    { name: '1 Hour', mm: 60 },
    { name: '30 min', mm: 30 },
    { name: '20 min', mm: 20 },
    { name: '15 min', mm: 15 },
    { name: '10 min', mm: 10 },
    { name: '7 min', mm: 7 },
    { name: '5 min', mm: 5 },
    { name: '2 min', mm: 2 },
    { name: '1 min', mm: 1 },
  ]
  for (let i = 0; i < my.times.length; i++) my.times[i].descr = my.times[i].name 
  my.timeN = 0

  my.imgHome = '/offline/under-50-mb/chess/images/chess/'
  my.sndHome = '/offline/under-50-mb/chess/images/sounds/'

  let s = ''
  //s += '<div>';
  s += '<audio id="sndmove" src="' + my.sndHome + 'clook.mp3" preload="auto"></audio>'
  s += '<audio id="sndtake" src="' + my.sndHome + 'take.mp3" preload="auto"></audio>'
  s += '<audio id="sndcheck" src="' + my.sndHome + 'no.mp3" preload="auto"></audio>'
  my.snds = []

  my.soundQ = true
  s += soundBtnCSS()

  s += '<div id="main" style="position:relative; width:' + my.bdWd + 'px; min-height:' + (my.bdHt + 150) + 'px; border: none;  margin:auto; display:block;">'
 // ;(s += wrap({ id: 'msg', tag: 'div', style: 'margin: 5px 0 0 0; font: bold 22px Arial; color: red; text-align:center;' }, 'Welcome')),
   s += wrap(
      { id: '', tag: 'div', style: 'margin: 0 0 5px 0; height:40px;' },
      wrap({ tag: 'btn', pos: 'abs', style: 'left:-39px;top:3px', fn: 'optPop()' }, 'New Game'),
      wrap({ tag: 'btn', pos: 'abs', style: 'left:57px;top:3px; width:35px; height:30px; padding:0;', fn: 'rotChg()' }, '<img src="images/chess-rotate.svg" style="height:28px; ">'),
      wrap({ id: 'msg', pos: 'abs', tag: 'div', style: 'pointer-events: none; left:0px; right:0px; top:7px; font: bold 22px Arial; color: red; text-align:center;' }, 'Welcome'),
      wrap({ tag: 'btn', pos: 'abs', style: 'right:31px;top:3px', fn: 'uiUndoMove()' }, 'Undo'),
      wrap({ id: 'sound', tag: 'div', cls: 'speaker', pos: 'abs', style: 'right:-1px;top:3px;', fn: 'soundToggle()' }, '<span></span>'),
    )

  // timers
  s += '<div id="timers" style="display:none; margin:0 0 5px 0; height:44px; border-radius:15px;">'
  s += '<div style="display:inline-block; float:left;">'
  s += '<div style="display:inline-block;" id="timer0"></div>'
  s += '<div style="display:inline-block; height:18px; width:24px; padding-top:6px;  border-radius:17px; border: 2px solid green; background-color:white; vertical-align:top; margin-top:12px; margin-left:3px;"></div>' //border: 2px solid #888;
  s += '</div>'
  s += '<div style="display:inline-block; float:right; ">'
  s += '<div style="display:inline-block; height:18px; width:24px; padding-top:6px; border-radius:17px; border: 2px solid green; background-color:black; vertical-align:top; margin-top:12px; margin-right:3px;"></div>'
  s += '<span id="timer1"></span>'
  s += '</div>'
  s += '</div>'

  // board etc
  s += '<div style="position: relative; width:' + (my.bdWd + 2) + 'px; height:' + (my.bdWd + 2) + 'px;  text-align:center; margin:auto;">'
  s += '<div id="board" style="position: absolute; top: 0;"></div> '
  s += '<div id="mouser" style="position: absolute; top: 0; width:' + my.bdWd + 'px; height:' + my.bdWd + 'px;"></div> '
  s += '<div id="drag" style="position:absolute; pointer-events: none; "></div>'
  s += '</div>'

  s += optPopHTML()

  // move list
  s += '<div id="moves" style="position: relative; margin: 5px 0 0 0; width:' + my.bdWd + 'px; height: 100px; ">'
  s += '<textarea style="width:99%; height: 100px;" id="movelist"></textarea>'
  s += '</div>'

  if (false) {
    // Analysis
    s += '<div>'
    s += '<a id="AnalysisToggleLink" href="uiAnalyzeToggle()">Analysis: Off</a>'
    s += '</div>'
  }

  // NB  hidden
  s += '<div id="output" style="display: none;"></div>'
  s += '<input id="FenTextBox" style="width:' + my.bdWd + 'px; display: none;" onchange="UIChangeFEN()"/>'

  s += wrap({ cls: 'copyrt', style: 'margin: 15px 0 0 0;' }, `&copy; 2022 Rod Pierce  v${version}`)

  s += '</div>' // main

  docInsert(s)

  soundToggle()

  // add clock to player but don't start yet
  for (let i = 0; i < my.players.length; i++) {
    my.players[i].clock = new DigiClock(27, '24', 'timer' + i)
  }

  my.drag = { n: 0, onQ: false, holdX: 0, holdY: 0 }
  let el = document.getElementById('mouser')
  my.moose = new Mouse(el)

  // let n = 1
  // for (let i = 1; i <= 20; i++) {
  //   let rQ = randRateAim(n / i, 0.1, 0.2, 0.3)
  //   if (rQ) {
  //     n++;
  //     console.log('RANDOM')
  //   }
  // }

  optPop()
  //gameNew()
}

// function playerChg() {
//   my.playerNum = 1 - my.playerNum // swap player

//   console.log('playerChg', my.playerNum, my.players[my.playerNum].name)
//   // swap clocks
//   my.players[my.playerNum].clock.resume()
//   my.players[1 - my.playerNum].clock.stop()
// }

function gameOver() {
  my.gameOverQ = true
  for (let i = 0; i < my.players.length; i++) {
    my.players[i].clock.stop()
  }
}

function gameNew() {
  let timersQ = false

  for (let i = 0; i < my.players.length; i++) {
    let p = my.players[i]

    // set player to user's chosen type
    // let div = document.getElementById('playerType' + i)
    // p.typ = div.selectedIndex
    p.typ = my['playerType' + i + 'Sel'].n
    
    console.log("my.players", my['playerType' + i + 'Sel'], my.players[i]);

    // get chosen time
    // let div = document.getElementById('timeType' + i)
    // let timeN = div.selectedIndex
    let timeN = my['timeType' + i + 'Sel'].n

    //mm = 10 // NB
    console.log('timeN', i, timeN, my.times[timeN])

    // set clock
    if (timeN == 0) {
      // first choice is "endless"
      p.clock.upQ = true
      p.clock.start()
      p.clock.stop()
    } else {
      timersQ = true
      p.clock.upQ = false
      let mm = my.times[timeN].mm
      p.clock.setTime(0, mm, 0.2)
      p.clock.start()
      p.clock.stop()
    }

    p.clock.id = i
  }

  my.imgSetN = my.imgSetSel.n
  console.log('imgSet', my.imgSetN)

  //console.log('gameNew', my.players)

  my.playerNum = 0

  //  timersQ = true
  if (timersQ) {
    my.players[my.playerNum].clock.start()
    let div = document.getElementById('timers')
    div.style.display = 'block'
  } else {
    let div = document.getElementById('timers')
    div.style.display = 'none'
  }

  my.moveN = 1

  document.getElementById('movelist').value = ''
  msg('Welcome')

  ensureAnalysisStopped()
  ResetGame() // GarboChess
  if (initBackgroundEngine()) {
    g_backgroundEngine.postMessage('go')
  }
  my.allMoves = []
  bdDraw()

  my.randCount = 1 // start at 1 so first few moves unlikely to be random
  my.gameOverQ = false

  let currType = my.players[my.playerNum].typ
  console.log('currType', currType, my.playerTypes[currType])
  if (my.playerTypes[currType].aiQ) {
    aiMove()
  }
}

function pcDrop(mouseX, mouseY) {
  console.log('pcDrop', elapsed())
  msg('')
  soundPlay('sndmove')

  my.dragDiv.style.visibility = 'hidden'

  my.endX = Math.floor(mouseX / my.tileSz)
  my.endY = Math.floor(mouseY / my.tileSz)
  my.drag.onQ = false

  let moves = GenerateValidMoves() // GarboChess
  let move = null
  for (let i = 0; i < moves.length; i++) {
    let sttPos = rot(my.startX, my.startY)
    let endPos = rot(my.endX, my.endY)

    if ((moves[i] & 0xff) == MakeSquare(sttPos.yn, sttPos.xn) && ((moves[i] >> 8) & 0xff) == MakeSquare(endPos.yn, endPos.xn)) {
      move = moves[i]
    }
  }

  if (!(my.startX == my.endX && my.startY == my.endY) && move != null) {
    // valid move?
    my.players[my.playerNum].clock.stop()

    updatePgnTextBox(move)
    my.allMoves[my.allMoves.length] = move
    MakeMove(move)

    // swap player
    my.playerNum = 1 - my.playerNum // ****** swap player
    my.players[my.playerNum].clock.resume()

    console.log('player changed to:', my.playerNum, my.players[my.playerNum].name, 'type' + my.players[my.playerNum].typ, elapsed())

    let currType = my.players[my.playerNum].typ
    console.log('currType', currType, my.playerTypes[currType])

    if (my.playerTypes[currType].aiQ) {
      if (initBackgroundEngine()) {
        g_backgroundEngine.postMessage('move ' + FormatMove(move))
      }

      updateFromMove(move)

      document.getElementById('FenTextBox').value = GetFen()

      aiMove()
    } else {
      // human
      pcsRedraw()
    }
  } else {
    pcsRedraw()
  }

  hilite()
}

// function setTime(ms) {
//   my.timeout = ms
// }

function hilite(td, clr) {
  if (td == null) {
    // remove all hiliting
    for (let y = 0; y < 8; ++y) {
      for (let x = 0; x < 8; ++x) {
        let td = my.bd[bdIndex(x, y)]
        td.style.boxShadow = ''
      }
    }
  } else {
    let inset = 'inset 0px 0px 18px ' + clr
    td.style.boxShadow = inset + ', ' + inset // twice

    //		console.log("td backgroundColor", getComputedStyle(td).backgroundColor);
    //		if (getComputedStyle(td).backgroundColor == "rgb(255, 206, 158)") {
    //			td.style.boxShadow = 'inset 0px 0px 18px #eee, inset 0px 0px 28px #eee';
    //		} else {
    //			td.style.boxShadow = 'inset 0px 0px 18px #eee, inset 0px 0px 18px #eee, inset 0px 0px 38px #eee'; // dark
    //		}
  }
}

function move2Tile(move, fromQ) {
  let n = fromQ ? move & 0xff : (move >> 8) & 0xff
  let row = ((n - 36) / 16) << 0
  let col = (n - 4) % 16

  let pos = rot(col, row)
  //let td = my.bd[row * 8 + col];
  return my.bd[bdIndex(pos.xn, pos.yn)]
}

// General Support Functions

function getRandomInt(min, max) {
  // inclusive min and max
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function soundBtnCSS() {
  let s = ''
  s += '<style> '
  s += ' .speaker { height: 30px; width: 30px; position: relative; overflow: hidden; display: inline-block; vertical-align:top; } '
  s += ' .speaker span { display: block; width: 9px; height: 9px; background-color: blue; margin: 10px 0 0 1px; }'
  s += ' .speaker span:after { content: ""; position: absolute; width: 0; height: 0; border-style: solid; border-color: transparent blue transparent transparent; border-width: 10px 16px 10px 15px; left: -13px; top: 5px; }'
  s += ' .speaker span:before { transform: rotate(45deg); border-radius: 0 60px 0 0; content: ""; position: absolute; width: 5px; height: 5px; border-style: double; border-color: blue; border-width: 7px 7px 0 0; left: 18px; top: 9px; transition: all 0.2s ease-out; }'
  s += ' .speaker:hover span:before { transform: scale(.8) translate(-3px, 0) rotate(42deg); }'
  s += ' .speaker.mute span:before { transform: scale(.5) translate(-15px, 0) rotate(36deg); opacity: 0; }'
  s += ' .speaker.mute span { background-color: #bbb; }'
  s += ' .speaker.mute span:after {border-color: transparent #bbb transparent #bbb;}'
  s += ' </style>'

  return s
}

function soundToggle() {
  let btn = 'sound'
  if (my.soundQ) {
    my.soundQ = false
    document.getElementById(btn).classList.add('mute')
  } else {
    my.soundQ = true
    document.getElementById(btn).classList.remove('mute')
  }
}

function soundPlay(id, simulQ) {
  if (!my.soundQ) return
  simulQ = typeof simulQ !== 'undefined' ? simulQ : false

  // console.log('soundPlay', id, my.snds)

  if (simulQ) {
    // play sound simultaneously
    if (id.length > 0) document.getElementById(id).play()
  } else {
    my.snds.push(id)
    soundPlayQueue(id)
  }
}

function soundPlayQueue(id) {
  // console.log('soundPlayQueue', id, my.snds)
  let div = document.getElementById(my.snds[0])
  div.play()
  div.onended = function () {
    my.snds.shift()
    if (my.snds.length > 0) soundPlayQueue(my.snds[0])
  }
}

function optPopHTML() {
  let s = ''
  s += '<div id="optpop" style="position:absolute; left:-500px; top:7px; width:' + (my.bdWd - 40) + 'px; padding: 5px; border-radius: 9px; background-color: #8ac; box-shadow: 8px 8px 5px 0px rgba(40,40,40,0.75); transition: all linear 0.3s; opacity:0; text-align: center; ">'

  s += '<div id="optInside" style="margin: 5px auto 5px auto;">'

  // black at top
  for (let i = my.players.length - 1; i >= 0; i--) {
    let p = my.players[i]

    s += '<div style="font: 15px Verdana; border: 3px solid ' + p.clr + '; background-color: rgba(0,0,255,0.08); padding: 0 0 15px 0; border-radius: 10px;   margin:3px;">'
    s += '<div style="font: 20px Verdana; padding:9px; text-align:left;">' + p.name + ' player:</div>'
    let ui = new UI({ id: 'playerType' + i, tag: 'sel', sels: my.playerTypes, lbl: 'Type:', val: my.playerTypes[i].name})
    s += ui.html 
    my['playerType' + i + 'Sel'] = ui

    s += '<div style="margin-top:5px;">'
    ui = new UI({ id: 'timeType' + i, tag: 'sel', sels: my.times, lbl: 'Time:' })
    s += ui.html 
    my['timeType' + i + 'Sel'] = ui

    s += '</div>'

    s += '</div>'
  }

  s += '</div>'

  s += '<div id="optInside" style="margin: 5px auto 5px auto;">'
  my.imgSetSel = new UI({ id: 'imgSet', tag: 'sel', sels: my.imgSets, lbl: 'Pieces:', lims: [0.5, 2.5, 0.1], val: 1 })
  s += my.imgSetSel.html 
s += '</div>'

  s += '<div style="float:right; margin: 0 0 5px 10px;">'
  s += '<button id="optYes" onclick="optYes()" style="z-index:2; font: 22px Arial;" class="btn" >&#x2714;</button>'
  s += '<button onclick="optNo()" style="z-index:2; font: 22px Arial;" class="btn" >&#x2718;</button>'
  s += '</div>'
  s += '</div>'
  return s
}

function getDropdownHTML(opts, funcName, id, chkNo) {
  let s = ''
  s += '<select id="' + id + '" style="font: 14px Arial; color: #6600cc; background: white; padding: 1px;line-height:30px; border-radius: 5px;">'
  for (let i = 0; i < opts.length; i++) {
    let idStr = id + i
    let chkStr = i == chkNo ? 'selected' : ''

    s += '<option id="' + idStr + '" value="' + opts[i] + '" style="height:21px;" ' + chkStr + ' >' + opts[i] + '</option>'
  }
  s += '</select>'
  //console.log("getDropdownHTML", s);
  return s
}

function optPop() {
  let pop = document.getElementById('optpop')
  pop.style.transitionDuration = '0.3s'
  pop.style.opacity = 1
  pop.style.zIndex = 12
  pop.style.left = '10px'
}

function optYes() {
  let pop = document.getElementById('optpop')
  pop.style.opacity = 0
  pop.style.zIndex = 1
  pop.style.left = '-999px'

  gameNew()
}

function optNo() {
  let pop = document.getElementById('optpop')
  pop.style.opacity = 0
  pop.style.zIndex = 1
  pop.style.left = '-999px'
}

// GarboChess functions from here on
function ensureAnalysisStopped() {
  if (my.analyzing && g_backgroundEngine != null) {
    g_backgroundEngine.terminate()
    g_backgroundEngine = null
  }
}

// function uiAnalyzeToggle() {
//   if (initBackgroundEngine()) {
//     if (!my.analyzing) {
//       g_backgroundEngine.postMessage('analyze')
//     } else {
//       ensureAnalysisStopped()
//     }
//     my.analyzing = !my.analyzing
//     document.getElementById('AnalysisToggleLink').innerText = my.analyzing ? 'Analysis: On' : 'Analysis: Off'
//   } else {
//     alert('Your browser must support web workers for analysis - (chrome4, ff4, safari)')
//   }
// }

function moveListAdd(s) {
  let div = document.getElementById('movelist')
  div.value += s + ' '
}

function updatePgnTextBox(move) {
  let s = ''

  if (g_toMove != 0) {
    // g_toMove is in GarboChess
    if (my.moveN > 1) s += ' '
    s += my.moveN + '. '
    my.moveN++
  }
  s += GetMoveSAN(move)
  moveListAdd(s)

  let mv = GetMoveSAN(move)

  if (mv.charAt(mv.length - 1) == '+') {
    msg('Check')
    soundPlay('sndcheck', true)
  }

  if (mv.charAt(mv.length - 1) == '#') {
    msg('CheckMate!')
    console.log('CheckMate!')
    gameOver()
    soundPlay('sndcheck', true)
  }

  if (mv.indexOf('x') > 0) {
    soundPlay('sndtake', true)
  }
}

function msg(s) {
  document.getElementById('msg').innerHTML = s
}

// function uiChangeTimePerMove() {
//   let timePerMove = document.getElementById('TimePerMove')
//   g_timeout = parseInt(timePerMove.value, 10)
// }

function finishMove(bestMove, value, timeTaken, ply) {
  if (bestMove != null) {
    uiPlayMove(bestMove, BuildPVMessage(bestMove, value, timeTaken, ply))
  } else {
    alert('Checkmate!')
  }
}

function uiPlayMove(move, pv) {
  updatePgnTextBox(move)

  my.allMoves[my.allMoves.length] = move
  MakeMove(move)

  updatePVDisplay(pv)

  updateFromMove(move)

  // hilite move
  let td = move2Tile(move, false)
  hilite(td, '#dd0')
  td = move2Tile(move, true)
  hilite(td, 'green')
}

function uiUndoMove() {
  if (my.allMoves.length == 0) {
    return
  }

  if (g_backgroundEngine != null) {
    g_backgroundEngine.terminate()
    g_backgroundEngine = null
  }

  let curTyp = my.players[my.playerNum].typ
  let nxtTyp = my.players[1 - my.playerNum].typ

  if (curTyp == 0 && nxtTyp == 0) {
    // both humans: can undo one step at a time
    UnmakeMove(my.allMoves[my.allMoves.length - 1])
    my.allMoves.pop()
    moveListAdd('Undo')
    my.playerNum = 1 - my.playerNum // swap player
  } else {
    // undo two moves, don't change playerNum
    if (my.allMoves.length >= 2) {
      UnmakeMove(my.allMoves[my.allMoves.length - 1])
      my.allMoves.pop()
      UnmakeMove(my.allMoves[my.allMoves.length - 1])
      my.allMoves.pop()
      moveListAdd('Undo2')
    }
  }

  bdDraw()
}

function updatePVDisplay(pv) {
  if (pv != null) {
    let outputDiv = document.getElementById('output')
    if (outputDiv.firstChild != null) {
      outputDiv.removeChild(outputDiv.firstChild)
    }
    outputDiv.appendChild(document.createTextNode(pv))
  }
}

function aiMove() {
  console.log('aiMove>>>', my.moveN, my.playerNum, my.players[my.playerNum].name, elapsed())
  if (my.moveN > 250) {
    // TODO: if 50 consecutive moves are made WITHOUT a capture or a pawn move, then the game ends in a draw
    msg('Draw (too many moves)')
    return
  }
  if (my.gameOverQ) return

  hilite()

  if (my.analyzing) {
    ensureAnalysisStopped()
    initBackgroundEngine()
    g_backgroundEngine.postMessage('position ' + GetFen())
    g_backgroundEngine.postMessage('analyze')
    return
  }

  let currType = my.players[my.playerNum].typ
  let playerType = my.playerTypes[currType]
  let aiLevel = playerType.aiLevel
  console.log('ai', currType, aiLevel)
  let maxPly = 1 // used in garbochess.js
  let randYN = 'n' // don't select random moves
  switch (aiLevel) {
    case 1:
      // every so often (around 1 in 4 moves = 0.25) select randomly from GarboChess's best moves
      randYN = randRateAim(my.randCount / my.moveN, 0.1, 0.25, 0.4) ? 'y' : 'n'
      maxPly = 1
      g_timeout = 40 // GarboChess
      break

    case 2:
      randYN = randRateAim(my.randCount / my.moveN, 0.1, 0.2, 0.3) ? 'y' : 'n'
      maxPly = getRandomInt(1, 3)
      g_timeout = 100
      break

    case 3:
      maxPly = getRandomInt(1, 3)
      g_timeout = 100
      break
    case 4:
      maxPly = getRandomInt(2, 5)
      g_timeout = 500
      break
    case 5:
      maxPly = 99
      g_timeout = 3000
      break
  }
  if (randYN == 'y') my.randCount++

  if (initBackgroundEngine()) {
    //console.log('aiMove postMessage ', g_timeout, maxPly, randYN, elapsed())
    g_backgroundEngine.postMessage('search ' + g_timeout + ' ' + maxPly + ' ' + randYN)
  } else {
    //Search(finishMove, 99, null);
    console.log('QQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQ')
    Search(finishMove, 2, null)
  }

  setTimeout('aiDone()', g_timeout + 300)
}

function randRateAim(actual, lo, aim, hi) {
  console.log('randRateAim', actual, lo, aim, hi)
  if (actual > hi) {
    // upper limit of how often to have random moves
    return false
  } else {
    if (actual < lo) {
      // lower limit of how often to have random moves
      return true
    } else {
      return Math.random() < aim
    }
  }
}

function aiDone() {
  soundPlay('sndmove')
  console.log('aiDone', my.playerNum, my.players[my.playerNum].name, elapsed())
  if (my.gameOverQ) return
  msg('')

  my.players[my.playerNum].clock.stop()
  my.playerNum = 1 - my.playerNum // ****** swap player
  my.players[my.playerNum].clock.resume()

  // Nadir Stt
  //let player = my.players[my.playerNum];
  //if (player.typ != 0) {
  //  aiMove()
  //}
  let currType = my.players[my.playerNum].typ
  console.log('aiDone type', currType, my.playerTypes[currType])
  if (my.playerTypes[currType].aiQ) {
    aiMove()
  }
}

function plyDone(bestMove, value, timeTaken, ply) {
  console.log('plyDone', bestMove, value, timeTaken, ply)
}

let g_backgroundEngineValid = true
let g_backgroundEngine

function initBackgroundEngine() {
  if (!g_backgroundEngineValid) {
    return false
  }

  if (g_backgroundEngine == null) {
    g_backgroundEngineValid = true
    try {
      g_backgroundEngine = new Worker('images/garbochess.js')
      g_backgroundEngine.onmessage = function (e) {
        if (e.data.match('^pv') == 'pv') {
          updatePVDisplay(e.data.substr(3, e.data.length - 3))
        } else if (e.data.match('^message') == 'message') {
          ensureAnalysisStopped()
          updatePVDisplay(e.data.substr(8, e.data.length - 8))
        } else {
          //console.log("*** g_backgroundEngine.onmessage", e.data);

          uiPlayMove(GetMoveFromString(e.data), null) // GetMoveFromString in GarboChess
        }
      }
      g_backgroundEngine.error = function (e) {
        console.log('Error from background worker:' + e.message)
      }
      g_backgroundEngine.postMessage('position ' + GetFen())
    } catch (error) {
      g_backgroundEngineValid = false
    }
  }

  return g_backgroundEngineValid
}

function updateFromMove(move) {
  let fromX = (move & 0xf) - 4
  let fromY = ((move >> 4) & 0xf) - 2
  let toX = ((move >> 8) & 0xf) - 4
  let toY = ((move >> 12) & 0xf) - 2

  // flags in GarboChess
  if (move & moveflagCastleKing || move & moveflagCastleQueen || move & moveflagEPC || move & moveflagPromotion) {
    pcsRedraw()
  } else {
    // let fromSquare = my.bd[fromY * 8 + fromX];
    let fromSquare = my.bd[bdIndex(fromX, fromY)]
    // let toDiv = my.bd[toY * 8 + toX];
    let toDiv = my.bd[bdIndex(toX, toY)]
    toDiv.innerHTML = ''
    pcsRedraw()
  }
}

function pcName(piece) {
  let pcTyp = null
  switch (piece & 0x7) {
    case piecePawn:
      pcTyp = 'p'
      break
    case pieceKnight:
      pcTyp = 'n'
      break
    case pieceBishop:
      pcTyp = 'b'
      break
    case pieceRook:
      pcTyp = 'r'
      break
    case pieceQueen:
      pcTyp = 'q'
      break
    case pieceKing:
      pcTyp = 'k'
      break
  }

  if (pcTyp == null) {
    return null
  } else {
    let imgSet = my.imgSets[my.imgSetN]
    let pcClr = piece & 0x8 ? 'w' : 'b'
    return my.imgHome + imgSet.prefix + pcClr + pcTyp + imgSet.ext
  }
}

function rotChg() {
  my.rotQ = !my.rotQ
  console.log('rotChg', my.rotQ)
  pcsRedraw()
  hilite()

  // labels
  for (let i = 0; i < 8; i++) {
    let div = document.getElementById('lblN' + i)
    let txt = (8 - i).toString()
    if (my.rotQ) txt = (i+1).toString()
    div.innerHTML = txt
  }
  for (let i = 0; i < 8; i++) {
    let div = document.getElementById('lblA' + i)
    let txt = String.fromCharCode(97 + i)
    if (my.rotQ) txt = String.fromCharCode(97 + (7-i))
    div.innerHTML = txt
  }
}

function bdIndex(xn, yn) {
  return yn * 8 + xn
}

function rot(xn, yn) {
  if (my.rotQ) {
    return { xn: 7 - xn, yn: 7 - yn }
  }
  return { xn: xn, yn: yn }
}

function pcsRedraw() {
  for (let y = 0; y < 8; ++y) {
    for (let x = 0; x < 8; ++x) {
      let td = my.bd[bdIndex(x, y)]

      let pos = rot(x, y)

      let piece = g_board[(pos.yn + 2) * 0x10 + pos.xn + 4]

      let pieceName = pcName(piece)

      if (pieceName != null) {
        let img = document.createElement('div')
        img.style.backgroundImage = 'url("' + pieceName + '")'
        img.style.backgroundSize = my.tileSz + 'px ' + my.tileSz + 'px'
        img.style.width = my.tileSz + 'px'
        img.style.height = my.tileSz + 'px'
        let divimg = document.createElement('div')
        divimg.appendChild(img)
        td.innerHTML = ''
        td.appendChild(divimg)
      } else {
        td.innerHTML = ''
      }
    }
  }
}

function bdDraw() {
  let bdDiv = document.getElementById('board')
  //let myNode = document.getElementById("board"); // 5 to 50 times slower
  while (bdDiv.firstChild) {
    bdDiv.removeChild(bdDiv.firstChild)
  }
  bdDiv.style.margin = '0px'
  bdDiv.style.padding = '0px'

  my.bd = []

  for (let y = 0; y < 8; ++y) {
    let tr = document.createElement('div')
    tr.style.height = my.tileSz + 'px'
    for (let x = 0; x < 8; ++x) {
      let td = document.createElement('div')
      td.style.display = 'inline-block'

      td.style.width = my.tileSz + 'px'
      td.style.height = my.tileSz + 'px'
      td.style.backgroundColor = (y ^ x) & 1 ? '#b58863' : '#f0d9b5'
      tr.appendChild(td)
      my.bd[bdIndex(x, y)] = td
    }

    bdDiv.appendChild(tr)
  }

  pcsRedraw()
  bdLbls()

  // g_changingFen = true
  document.getElementById('FenTextBox').value = GetFen()
  // g_changingFen = false
}

function bdLbls() {
  let bdDiv = document.getElementById('board')

  for (let i = 0; i < 8; i++) {
    let lbl = document.createElement('div')
    lbl.id = 'lblN' + i
    // lbl.style.display = 'inline-block'
    lbl.style.position = 'absolute'
    let txt = (8 - i).toString()
    if (my.rotQ) txt = (i+1).toString()
    lbl.innerHTML = txt
    //td.style.margin = '0px'
    lbl.style.textAlign = 'right'

    //lbl.style.border = '1px solid blue'
    lbl.style.font = '18px Arial'
    lbl.style.left = -5 - my.tileSz + 'px'
    lbl.style.top = 15 + my.tileSz * i + 'px'
    lbl.style.width = my.tileSz + 'px'
    lbl.style.height = my.tileSz + 'px'
    bdDiv.appendChild(lbl)
  }

  for (let i = 0; i < 8; i++) {
    let lbl = document.createElement('div')
    lbl.id = 'lblA' + i
    // lbl.style.display = 'inline-block'
    lbl.style.position = 'absolute'
    let txt = String.fromCharCode(97 + i)
    if (my.rotQ) txt = String.fromCharCode(97 + (7-i))
    lbl.innerHTML = txt
    //td.style.margin = '0px'
    lbl.style.textAlign = 'center'

    //lbl.style.border = '1px solid blue'
    lbl.style.font = '18px Arial'
    lbl.style.left = -5 + my.tileSz * i + 'px'
    lbl.style.top = 1 + my.tileSz * 8 + 'px'
    lbl.style.width = my.tileSz + 'px'
    lbl.style.height = my.tileSz + 'px'
    bdDiv.appendChild(lbl)
  }

  document.getElementById('moves').style.marginTop = '23px'
}

// Clock
function timesUp(me) {
  console.log('timesUp', me.id)
  let p = my.players[me.id]
  msg(p.name + "'s Time is Up! ")
}

function DigiClock(ht, mode, divName) {
  this.numHt = ht
  this.mode = mode

  this.upQ = true
  this.fromTime = 0

  this.hhQ = false
  this.mmQ = true
  this.ssQ = true
  this.msQ = false

  this.numWd = this.numHt * 0.45
  this.numGap = this.numWd * 0.5

  this.border = this.numHt * 0.3
  this.ht = this.numHt + this.border * 2

  // calculate length based on format
  let wd = 0
  let colonWd = this.numWd * 0.7
  if (this.hhQ) wd += 2 * (this.numWd + this.numGap) + colonWd
  if (this.mmQ) wd += 2 * (this.numWd + this.numGap) + colonWd
  if (this.ssQ) wd += 2 * (this.numWd + this.numGap) + colonWd
  if (this.msQ) wd += 3 * (this.numWd + this.numGap) + colonWd
  wd -= this.numGap
  wd -= colonWd
  wd += this.numGap / 2 // fudge, don't know why needed, maybe border mismatch?

  this.wd = wd + this.border * 2

  //console.log('DigiClock', wd, this)

  this.typ = 'led'
  switch (this.typ) {
    case 'lcd':
      this.clr = { bg: '#ccc', border: '2px solid #888', on: '#222', off: '#ccc', shadow: '#ccc', shadowBlur: 0 }
      break
    case 'led':
      this.clr = { bg: '#222', border: '2px solid black', on: 'rgb(100, 255, 0)', off: 'rgb(50, 80, 0)', shadow: 'rgb(100, 255, 0)', shadowBlur: 33 }
      //  this.clr = { bg: '#222', border: '2px solid black', on: 'rgb(100, 255, 0)', off: 'rgb(50, 50, 0)', shadow: 'rgb(100, 255, 0)', shadowBlur: 33 }
      break
    default:
  }

  let div = document.getElementById(divName)
  div.style.height = this.ht + 'px'
  div.style.width = this.wd + 'px'

  this.el = document.createElement('canvas')
  div.appendChild(this.el)

  this.el.style.backgroundColor = this.clr.bg
  this.el.style.borderRadius = '10px'
  //this.el.style.border = this.clr.border;
  let ratio = 2
  this.el.width = this.wd * ratio
  this.el.height = this.ht * ratio
  this.el.style.width = this.wd + 'px'
  this.el.style.height = this.ht + 'px'
  this.g = this.el.getContext('2d')
  this.g.setTransform(ratio, 0, 0, ratio, 0, 0)

  this.numbers = {
    n0: [1, 1, 1, 0, 1, 1, 1],
    n1: [0, 0, 1, 0, 0, 1, 0],
    n2: [1, 0, 1, 1, 1, 0, 1],
    n3: [1, 0, 1, 1, 0, 1, 1],
    n4: [0, 1, 1, 1, 0, 1, 0],
    n5: [1, 1, 0, 1, 0, 1, 1],
    n6: [0, 1, 0, 1, 1, 1, 1],
    n7: [1, 0, 1, 0, 0, 1, 0],
    n8: [1, 1, 1, 1, 1, 1, 1],
    n9: [1, 1, 1, 1, 0, 1, 1],
    A: [1, 1, 1, 1, 1, 1, 0],
    P: [1, 1, 1, 1, 1, 0, 0],
  }

  this.stt = performance.now()
  this.sofar = 0
  //this.stopQ = false;

  this.update() // just to show digits
}

DigiClock.prototype.setTime = function (h, m, s) {
  this.fromTime = ((h * 60 + m) * 60 + s) * 1000
  this.sofar = 0
  this.stt = performance.now()
  this.update()
}

DigiClock.prototype.start = function () {
  this.stt = performance.now()
  this.stopQ = false
  this.sofar = 0
  this.loop()
}

DigiClock.prototype.stop = function () {
  this.stopQ = true
  this.sofar = this.total()
  console.log('stop', this.id, this.sofar / 1000, elapsed(), this.stop.caller.name)
}
DigiClock.prototype.resume = function () {
  this.stt = performance.now()
  this.stopQ = false
  console.log('resume', this.id, this.sofar / 1000, elapsed(), this.resume.caller.name)
  this.loop()
}
DigiClock.prototype.loop = function () {
  if (!this.stopQ) {
    this.update()
    requestAnimationFrame(this.loop.bind(this))
  }
}
DigiClock.prototype.total = function () {
  let elapsed = performance.now() - this.stt
  elapsed += this.sofar
  return elapsed
}

DigiClock.prototype.clear = function () {
  this.g.clearRect(0, 0, this.wd, this.ht)
}

DigiClock.prototype.update = function () {
  this.g.clearRect(0, 0, this.wd, this.ht)

  let elapsed = this.total()
  if (!this.upQ) {
    elapsed = this.fromTime - elapsed
    if (elapsed < 0) {
      if (!this.stopQ) {
        // only if running
        this.stopQ = true
        timesUp(this)
        elapsed = 0
      }
    }
  }

  let hours = (elapsed / 3.6e6) | 0
  let minutes = ((elapsed % 3.6e6) / 6e4) | 0
  let seconds = ((elapsed % 6e4) / 1e3) | 0
  let millis = elapsed % 1e3 | 0

  // convert to "01" style
  if (hours < 10) {
    hours = '0' + hours
  }
  if (minutes < 10) {
    minutes = '0' + minutes
  }
  if (seconds < 10) {
    seconds = '0' + seconds
  }
  millis = pad('000', '' + millis, true)

  let timeStr = ''
  if (this.hhQ) timeStr += hours
  if (this.mmQ) timeStr += minutes
  if (this.ssQ) timeStr += seconds
  if (this.msQ) timeStr += millis

  // draw, with colon every 2nd num
  let posX = this.border
  let posY = this.border
  for (let i = 0; i < timeStr.length; i++) {
    if ('n' + timeStr[i] in this.numbers) {
      this.drawNum(posX, posY, this.numbers['n' + timeStr[i]])
      posX += this.numWd
      posX += this.numGap
      if (i % 2 && i < timeStr.length - 2) {
        this.setClr(seconds % 2)
        posX += this.numWd * 0.15
        this.colon(posX, posY + this.numHt / 2, seconds)
        posX += this.numWd * 0.55
        //posX += this.numGap
      }
    }
  }

  // if (this.mode == 'am') {
  // 	if (elapsed.getHours() < 12) {
  // 		this.drawNum(i, this.midX, this.midY, this.numbers.A, 0.6);
  // 	} else {
  // 		this.drawNum(i, this.midX, this.midY, this.numbers.P, 0.6);
  // 	}
  // }
}

DigiClock.prototype.drawNum = function (x, y, numArray, scale) {
  scale = typeof scale !== 'undefined' ? scale : 1

  for (let i = 0; i < numArray.length; i++) {
    this.segment(x, y, numArray[i], i, scale)
  }
}
DigiClock.prototype.segment = function (x, y, onQ, position, scale) {
  this.setClr(onQ)
  //if (test) {
  let startX = x
  let startY = y
  let m = this.numHt * 0.09
  let wd, ht
  if (position === 0 || position === 3 || position === 6) {
    wd = this.numHt * 0.36
    ht = this.numHt * 0.09
  } else {
    wd = this.numHt * 0.09
    ht = this.numHt * 0.36
  }

  if (scale != 1) {
    m *= scale
    wd *= scale
    ht *= scale
  }

  let g = this.g
  switch (position) {
    case 0:
      g.bar(startX + m, startY, wd, ht)
      break
    case 1:
      g.bar(startX, startY + m, wd, ht)
      break
    case 2:
      g.bar(startX + wd + ht, startY + m, wd, ht)
      break
    case 3:
      g.bar(startX + m, startY + wd + ht, wd, ht)
      break
    case 4:
      g.bar(startX, startY + m + wd + ht, wd, ht)
      break
    case 5:
      g.bar(startX + wd + ht, startY + m + wd + ht, wd, ht)
      break
    case 6:
      g.bar(startX + m, startY + 2 * wd + ht + m, wd, ht)
      break
  }
  //}
}

DigiClock.prototype.colon = function (x, y, sec) {
  let height = this.numHt * 0.15
  let width = height * 0.5
  let yLen = height * 0.4

  let g = this.g
  if (sec % 2) {
    g.fillStyle = this.clr.on
  }

  g.bar(x, y - yLen - height, width, height)
  g.bar(x, y + yLen, width, height)
}

DigiClock.prototype.setClr = function (onQ) {
  let g = this.g

  g.shadowColor = this.clr.shadow
  if (onQ) {
    g.fillStyle = this.clr.on
    g.shadowBlur = this.clr.shadowBlur
  } else {
    g.fillStyle = this.clr.off
    g.shadowBlur = 0
  }
}

CanvasRenderingContext2D.prototype.bar = function (x, y, w, h) {
  //console.log('bar',x, y, w, h)
  let g = this
  if (h < w) {
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + w, y)
    g.lineTo(x + w + h / 2, y + h / 2)
    g.lineTo(x + w, y + h)
    g.lineTo(x, y + h)
    g.lineTo(x - h / 2, y + h / 2)
    g.closePath()
    g.fill()
  } else {
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + w / 2, y - w / 2)
    g.lineTo(x + w, y)
    g.lineTo(x + w, y + h)
    g.lineTo(x + w / 2, y + h + w / 2)
    g.lineTo(x, y + h)
    g.closePath()
    g.fill()
  }
}

function PlayBtn(w, id, fn, onClass, offClass) {
  this.w = w
  this.id = id
  this.fn = fn
  this.onClass = onClass
  this.offClass = offClass
}
PlayBtn.prototype.html = function () {
  let w = this.w

  let s = ''

  s += '<style type="text/css">'

  s += '.btn {display: inline-block; position: relative; width:' + w + 'px; height:' + w + 'px; margin-right:' + w * 0.2 + 'px; padding: .6em; border: 0 solid rgba(208,208,248,1); border-radius: 10em; background: linear-gradient(#fff, #ccf), #c9c5c9; box-shadow: 0 3 4 rgba(0,0,0,.4); }'
  s += '.btn:hover {background: linear-gradient(#f5f5f5, #b9b9b9), #c9c5c9; }'
  s += '.btn:before, button:after {content: " "; position: absolute; }'
  s += '.btn:active {top:' + w * 0.05 + 'px; box-shadow: 0 ' + w * 0.02 + 'px ' + w * 0.03 + 'px rgba(0,0,0,.4); }'

  s += '.play:before {  left: ' + w * 0.36 + 'px; top: ' + w * 0.22 + 'px; width: 0; height: 0; border: ' + w * 0.3 + 'px solid transparent; border-left-width: ' + w * 0.4 + 'px; border-left-color: blue;  }'
  s += '.play:hover:before {border-left-color: yellow; }'

  s += '.pause:before, .pause:after {display: block; left: ' + w * 0.29 + 'px; top: ' + w * 0.28 + 'px; width: ' + w * 0.19 + 'px; height: ' + w * 0.47 + 'px; background-color: blue; }'
  s += '.pause:after {left: ' + w * 0.54 + 'px; }'
  s += '.pause:hover:before, .pause:hover:after {background-color: yellow; }'

  s += '.stop:before, .stop:after {display: block; left: ' + w * 0.26 + 'px; top: ' + w * 0.26 + 'px; width: ' + w * 0.47 + 'px; height: ' + w * 0.47 + 'px; background-color: blue; border: none;}'
  s += '.stop:hover:before, .stop:hover:after {background-color: yellow; }'

  s += '</style>'

  s += '<button id="' + this.id + '" class="btn play" onclick="' + this.fn + '" ></button>'

  //console.log('name',this.constructor.name)

  return s
}

PlayBtn.prototype.toggle = function () {
  let div = document.getElementById(this.id)
  if (my.playQ) {
    my.playQ = false
    div.classList.add(this.offClass)
    div.classList.remove(this.onClass)
    my.digi.stop()
  } else {
    my.playQ = true
    div.classList.add(this.onClass)
    div.classList.remove(this.offClass)
    my.digi.resume()
  }
}

function pad(padFull, str, leftPadded) {
  // need a full pad, like '0000', but result is 10s times faster!
  if (str == undefined) return padFull
  if (leftPadded) {
    return (padFull + str).slice(-padFull.length)
  } else {
    return (str + padFull).substring(0, padFull.length)
  }
}

function elapsed() {
  return (performance.now() - my.sttTime) / 1000
}

class Mouse {
  constructor(el) {
    console.log('new moose')
    el.addEventListener('touchstart', this.onTouchStart.bind(this), false)
    el.addEventListener('touchmove', this.onTouchMove.bind(this), false)
    window.addEventListener('touchend', this.onTouchEnd.bind(this), false)
    el.addEventListener('mousedown', this.onMouseDown.bind(this), false)
    el.addEventListener('mousemove', this.onMouseMove.bind(this), false)
    window.addEventListener('mouseup', this.onMouseUp.bind(this), false)
    this.el = el
    this.ratio = 1
    this.lastTouch = null
  }
  onTouchStart(ev) {
    console.log('onTouchStart', this)
    let touch = ev.targetTouches[0]
    this.lastTouch = touch
    ev.clientX = touch.clientX
    ev.clientY = touch.clientY
    ev.touchQ = true
    this.onMouseDown(ev)
  }
  onTouchMove(ev) {
    let touch = ev.targetTouches[0]
    this.lastTouch = touch
    ev.clientX = touch.clientX
    ev.clientY = touch.clientY
    ev.touchQ = true
    this.onMouseMove(ev)
  }
  onTouchEnd(ev) {
    let touch = this.lastTouch
    ev.clientX = touch.clientX
    ev.clientY = touch.clientY
    ev.touchQ = true

    my.moose.onMouseUp(ev)
  }
  onMouseDown(ev) {
    let mousePt = this.mousePos(ev)

    my.startX = Math.floor(mousePt.x / my.tileSz)
    my.startY = Math.floor(mousePt.y / my.tileSz)
    my.drag.holdX = mousePt.x - my.startX * my.tileSz
    my.drag.holdY = mousePt.y - my.startY * my.tileSz
    //console.log('onMouseDown', my.startX, my.startY,  my.rotQ)

    let moves = GenerateValidMoves() // GarboChess

    let okMoves = []
    for (let i = 0; i < moves.length; i++) {
      let pos = rot(my.startX, my.startY)

      //if ((moves[i] & 0xff) == MakeSquare(my.startY, my.startX)) {
      if ((moves[i] & 0xff) == MakeSquare(pos.yn, pos.xn)) {
        okMoves.push(moves[i])
      }
    }

    if (okMoves.length > 0) {
      my.drag.onQ = true

      let pos = rot(my.startX, my.startY)

      let piece = g_board[(pos.yn + 2) * 0x10 + pos.xn + 4]

      my.dragDiv = document.getElementById('drag')
      my.dragDiv.innerHTML = '<img src="' + pcName(piece) + '" style="width:' + my.pcWd + 'px;">'
      my.dragDiv.style.left = mousePt.x - my.drag.holdX + 'px'
      my.dragDiv.style.top = mousePt.y - my.drag.holdY + 'px'
      my.dragDiv.style.visibility = 'visible'

      hilite() // clear all hiliting (from previous player)

      for (let i = 0; i < okMoves.length; i++) {
        let move = okMoves[i]

        let td = move2Tile(move, false)
        hilite(td, '#eee')

        if (i == 0) {
          td = move2Tile(move, true)
          // remove image from source square
          while (td.firstChild) {
            td.removeChild(td.firstChild)
          }
        }
      }
    }

    ev.preventDefault()
  }
  onMouseMove(ev) {
    if (!my.drag.onQ) return

    let mouse = this.mousePos(ev)
    my.dragDiv.style.left = mouse.x - my.drag.holdX + 'px'
    my.dragDiv.style.top = mouse.y - my.drag.holdY + 'px'
  }
  onMouseUp(ev) {
    if (my.drag.onQ) {
      my.drag.onQ = false
      let mouse = this.mousePos(ev)
      pcDrop(mouse.x, mouse.y)
    }
    document.body.style.cursor = 'default'
  }
  mousePos(ev) {
    let bRect = this.el.getBoundingClientRect()
    return {
      x: (ev.clientX - bRect.left) * (bRect.width / this.ratio / bRect.width),
      y: (ev.clientY - bRect.top) * (bRect.height / this.ratio / bRect.height),
    }
  }
}

my.theme = localStorage.getItem('theme')
my.lineClr = my.theme == 'dark' ? 'white' : 'black'

my.opts = { name: 'user' }
function optGet(name) {
  let val = localStorage.getItem(`mif.${name}`)
  if (val == null) val = my.opts[name]
  return val
}
function optSet(name, val) {
  localStorage.setItem(`mif.${name}`, val)
  my.opts[name] = val
}


window.addEventListener('storage', themeChg)
themeChg()

function themeChg() {
  my.theme = localStorage.getItem('theme')
  console.log('themeChg to', my.theme)
  if (my.theme == 'dark') {
    my.noClr = 'black'
    my.yesClr = '#036'
  } else {
    my.noClr = '#f8f8f8'
    my.yesClr = '#dfd'
  }
}

class Opt {
  constructor(item, str = '') {
    this.app = 'chess'
    this.item = item

    this.strQ = typeof item == 'string'
    if (this.strQ) {
      this.id = item
      this.str = str
    } else {
      this.id = item.id
      this.str = item.val
    }

    if (my.opts == undefined) my.opts = []
    my.opts[this.id] = this
  }
  get val() {
    let stored = localStorage.getItem(this.app + '.' + this.id)
    return stored == null ? this.str : stored
  }
  set val(v) {
    localStorage.setItem(this.app + '.' + this.id, v)
    // console.log('Opt save ', this.app + '.' + this.id)
    if (this.strQ) this.str = v
  }
}

class UI {
  // constructor(id, sels, val = '', lbl = '', fn = null) {
  constructor({ id = '', tag = 'sld', sels = [], lims = [0, 100, 1], val = '', style = '', valQ = true, lbl = '', fn = '' }, ...mores) {
    this.id = id
    this.tag = tag
    this.sels = sels
    this.lims = lims
    // this.val = val
    this.lbl = lbl
    this.style = style
    this.valShowQ = valQ
    this.fn = fn
    this.opt = new Opt(this)

    let stored = this.opt.val
    this.value = stored == null ? val : stored
    console.log('stored', id, stored, this.value)

    this.sel = this.sels[this.n]

    // for (let i = 0; i < this.sels.length; i++) {
    //   let sel = this.sels[i]
    //   if (this.value == sel.name) {
    //     this.n = i
    //     this.sel = sel
    //   }
    // }
  }
  get n() {
    for (let i = 0; i < this.sels.length; i++) {
      let sel = this.sels[i]
      if (this.value == sel.name) return i
    }
    return 0
  }
  get html() {
    let s = ''
    //s += wrap({ id: this.id, tag: 'radio', style: 'font: 18px Arial; text-align:center;', opts: this.sels, txt: this.value, lbl: this.lbl, fn: "my.opts['" + this.id + "'].item.onChg" })

    switch (this.tag) {
      case 'radio':
        for (let i = 0; i < this.sels.length; i++) {
          let chk = ''
          let idi = this.id + i
          let sel = this.sels[i]
          if (sel.name == this.value) chk = 'checked'

          s += '<div style="display:inline-block; white-space: nowrap;">'
          s += '<input id="' + idi + '" type="radio" name="' + this.id + '" value="' + sel.name + '" onclick="my.opts[\'' + this.id + '\'].item.onChg(this.value);" ' + chk + ' >'
          s += '<label for="' + idi + '"  onclick="my.opts[\'' + this.id + '\'].item.onChg(this.value);">'
          s += sel.name + '</label>&nbsp;'
          s += '</div>'
        }
        // console.log('radio', s)
        break

      case 'sel':
        if (this.lbl.length > 0) s += '<label class="label">' + this.lbl + ' '
        s += '<select class="select" onchange="my.opts[\'' + this.id + '\'].item.onChg(this.value)";>'
        for (let i = 0; i < this.sels.length; i++) {
          let sel = this.sels[i]
          let idStr = this.id + i
          let chkStr = sel.descr == this.value ? ' selected ' : ''
          s += '<option id="' + idStr + '" value="' + sel.name + '"' + chkStr + '>' + sel.descr + '</option>\n'
        }
        s += '</select>'
        if (this.lbl.length > 0) s += '</label>'
        break

      case 'sld':
        let txt = 'min="' + this.lims[0] + '" max="' + this.lims[1] + '" step="' + this.lims[2] + '", value="' + this.value + '"'
        s += wrap({ id: this.id, tag: 'sld', style: '', lbl: this.lbl, txt: txt, fn: "my.opts['" + this.id + "'].item.onChg(this.value)" })
        s += '<span id="' + this.id + '0">' + this.value + '</span>'
        break
    }

    return s
  }

  get val() {
    return this.value
  }
  set val(v) {
    console.log('set val', this.id, v)
    this.value = v
    let div = document.getElementById(this.id)
    if (div == null) {
      // not on page yet
    } else {
      div.value = this.value
      //console.log(' div.value',  div.value)
      if (this.valShowQ) document.getElementById(this.id + '0').innerHTML = this.value
    }
  }
  onChg(v) {
    console.log('onChg', v)
    this.value = v
    this.sel = this.sels[this.n]
    my.opts[this.id].val = this.value
    //document.getElementById(this.id).value = this.value
    if (this.fn) this.fn()
  }
  update() {
    document.getElementById(this.id).value = this.value
    if (this.valShowQ) document.getElementById(this.id + '0').innerHTML = this.value
    console.log('update', this)
  }
  save() {
    console.log('save', this.id, this.val)
  }
}

function docInsert(s) {
  let div = document.createElement('div')
  div.innerHTML = s
  let script = document.currentScript
  script.parentElement.insertBefore(div, script) // Add the newly-created div before script location
}

function wrap({ id = '', cls = '', pos = 'rel', style = '', txt = '', tag = 'div', lbl = '', fn = '', opts = [] }, ...mores) {
  let s = ''
  s += '\n'

  txt += mores.join('')

  let noProp = 'event.stopPropagation(); '

  // prettier-ignore
  let tags = {
    btn:  {stt: '<button ' + (fn.length > 0 ? ' onclick="' + noProp + fn + '" ' : ''), cls:'btn', fin:'>' + txt + '</button>'},
    can:  {stt: '<canvas ', cls:'', fin:'></canvas>'},
    div:  {stt: '<div ' + (fn.length > 0 ? ' onclick="' + fn + '" ' : ''), cls:'', fin:' >' + txt + '</div>'},
    edit: {stt: '<textarea onkeyup="' + fn + '" onchange="' + fn + '"', cls:'', fin:' >' + txt + '</textarea>'},
    inp:  {stt: '<input value="' + txt + '"' + (fn.length > 0 ? '  oninput="' + fn + '" onchange="' + fn + '"' : ''), cls:'input', fin:'>' + (lbl.length > 0 ? '</label>' : '')},
    out:  {stt: '<span ', cls:'output', fin:' >' + txt + '</span>' + (lbl.length > 0 ? '</label>' : '')},
    radio:{stt:'<div ', cls:'radio', fin:'>\n'},
    sel:  {stt: '<select ' + (fn.length > 0 ? ' onchange="' + fn + '"' : ''), cls:'select', fin:'>\n'},
    sld:  {stt:'<input type="range" ' + txt + ' oninput="' + noProp + fn + '" onchange="'  + noProp + fn + '"', cls:'select', fin: '>' + (lbl.length > 0 ? '</label>' : '')},
  }

  let type = tags[tag]

  if (lbl.length > 0) s += '<label class="label">' + lbl + ' '

  s += type.stt
  if (cls.length == 0) cls = type.cls
  if (tag == 'div') style += fn.length > 0 ? ' cursor:pointer;' : ''

  if (id.length > 0) s += ' id="' + id + '"'
  if (cls.length > 0) s += ' class="' + cls + '"'
  if (pos == 'dib') s += ' style="position:relative; display:inline-block;' + style + '"'
  if (pos == 'rel') s += ' style="position:relative; ' + style + '"'
  if (pos == 'abs') s += ' style="position:absolute; ' + style + '"'

  // if (tag == 'sld') s += '>'
  s += type.fin

  if (tag == 'radio') {
    for (let i = 0; i < opts.length; i++) {
      let chk = ''
      if (i == 0) chk = 'checked'
      let idi = id + i
      let lbl = opts[i]
      s += '<input id="' + idi + '" type="radio" name="' + id + '" value="' + lbl.name + '" onclick="' + fn + '(' + i + ');" ' + chk + ' >'
      s += '<label for="' + idi + '">' + lbl.name + ' </label>'
    }
    s += '</div>'
  }
  if (tag == 'sel') {
    for (let i = 0; i < opts.length; i++) {
      let opt = opts[i]
      let idStr = id + i
      let chkStr = opt.name == txt ? ' selected ' : ''
      s += '<option id="' + idStr + '" value="' + opt.name + '"' + chkStr + '>' + opt.descr + '</option>\n'
    }
    s += '</select>'
    if (lbl.length > 0) s += '</label>'
  }

  s += '\n'
  //console.log('wrap', tag + '\n', s + '\n')

  return s.trim()
}
init()
