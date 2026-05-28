class BattleEngine {
    create(tagName, className = null, parent = null, children = [], innerHTML = null) {
        let el = document.createElement(tagName);
        if(className) el.className = className;
        if(parent) parent.append(el);
        if(children) el.append(...children);
        if(innerHTML) el.innerHTML = innerHTML;
        return el;
    }
    getRandomInt(max) {
        return Math.floor(Math.random() * Math.floor(max));
    }
}

class BattleShipField extends BattleEngine {
    el;
    hidden = false;
    shiplist;
    progress;
    opponent;
    name = 'BattleShipField';
    size = 10;
    colsBase = ['a','b','c','d','e','f','g','h','i','j','k','l','m','n','o','p','q','r','s','t','u','v'];
    cols = ['a','b','c','d','e','f','g','h','i','j'/*,'k','l','m','n'*/];
    rowsBase = [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22];
    rows = [1,2,3,4,5,6,7,8,9,10/*,11,12,13,14*/];
    tableColumns = [];
    tableRows = [];
    maxShipLength = 4;
    edgeSizeByMaxshipsize = {2:5, 3:7, 4:10, 5:13, 6:16, 7:21};
    states = [
        'available', 'ship', 'btoom', 'reserv', 'reserved', 'burn', 'overburned', 'shiphover',
    ];
    statesRejectable = [2,4,5,6];
    statesHiddenVisible = [2,4,5,6];
    cells = [];
    state = [];
    shipListIndex = {};
    shipListSlimm = {};
    fieldShipIndex = {};
    fieldShipSlim = {};
    hightlightOne = 0;
    percentAlive = 100;
    responseDelay = 600;
    responseAuto = false;
    onResponseEnd = null;

    constructor({el, progress, shiplist, hidden = false, opponent = null, name='BattleShipField', size = 5}) {
        size*=1;
        super(...arguments)
        let edgeSize = this.edgeSizeByMaxshipsize[size] ?? 10;
        this.el = el;
        this.name = name;
        this.size = edgeSize;
        this.shiplist = shiplist;
        this.progress = progress;
        this.hidden = hidden;
        this.opponent = opponent;
        this.enabled = true;
        this.cols = this.colsBase.slice(0,edgeSize);
        this.rows = this.rowsBase.slice(0,edgeSize);
        this.maxShipLength = size;
        this.buildField();
        this.buildState();
        this.placeShips();
        this.update();
    }

    setEnabled(enabled) {
        this.enabled = enabled;
        this.el.dataset.enabled = (enabled) ? 1 : 0;
    }

    buildField() {
        let elColGroup = this.create('colgroup', null, this.el);
        let elTopRow = this.create('tr', null, this.el);
        ['',...this.cols].forEach(value => {
            let th = this.create('td', 'b-field_cell b-field_cell--top', elTopRow, [], value);
            let col = this.create('col', '', elColGroup, [], null);
            if(value) this.tableColumns.push(col);
        })
        this.rows.forEach((value, i) => {
            let elRow = this.create('tr', null, this.el);
            let elRed = this.create('td', 'b-field_cell b-field_cell--side', elRow, [], value);
            this.cells[i] = [];
            this.cols.forEach((col, j)=>{
                let elCell = this.create('td', 'b-field_cell b-field_cell--available', elRow, [], '');
                this.cells[i][j] = elCell;
                elCell.addEventListener('click', () => this.btoom(j, i));
                elCell.addEventListener('mouseover', this.hoverHandler.bind(this, j, i));
                elCell.addEventListener('mouseleave', this.hoverHandler.bind(this, null, null));
            });
            this.tableRows.push(elRow);
        });
        for(let l = this.maxShipLength; l > 0; l--){
            this.shipListIndex[l] = new Array();
        }
        // if size == 10
        let listRows = [
            [],
            [0,4,0,2,0,2,0,1,0,1,0,0,0,0,0,0],
            [],
            [0,3,0,3,0,2,0,1,0,1],
        ];
        if(this.maxShipLength == 2) {
            listRows = [
                [], [0,2,0,2],
                [], [0,1,0,1,0,1],
            ];
        }
        if(this.maxShipLength == 3) {
            listRows = [
                [], [0,3,0,1,0,1],
                [], [0,2,0,2,0,1],
            ];
        }
        if(this.maxShipLength == 5) {
            listRows = [
                [], [0,5,0,3,0,3,0,2,0,2,0,1,0,1,0,1],
                [], [0,4,0,4,0,3,0,2,0,2,0,1,0,1,0],
            ];
        }
        if (this.maxShipLength == 6) {
            listRows = [
                [],                                // пустая строка
                [0, 6, 0, 5, 0, 5, 0, 4],         // 1×6, 2×5, 1×4
                [],                                // пустая
                [0, 4, 0, 4, 0, 3, 0, 3, 0, 3, 0, 3], // 2×4, 4×3
                [],                                // пустая
                [0, 2, 0, 2, 0, 2, 0, 2, 0, 2, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1] // 5×2, 6×1
            ];
        }        
        if (this.maxShipLength == 7) {
            listRows = [
                [],                                      // пустая
                [0, 7, 0, 6, 0, 6],                    // 7, 6, 6
                [],                                      // пустая
                [0, 5, 0, 5, 0, 5, 0, 4, 0, 4],        // 5,5,5,4,4
                [],                                      // пустая
                [0, 4, 0, 4, 0, 3, 0, 3, 0, 3, 0, 3, 0, 3], // 4,4,3,3,3,3,3
                [],                                      // пустая
                [0, 2, 0, 2, 0, 2, 0, 2, 0, 2, 0, 2],  // 2,2,2,2,2,2
                [],                                      // пустая
                [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1] // 1,1,1,1,1,1,1
            ];
        }        


        
        listRows.forEach(listRow => {
            if(listRow.length == 0){
                let listRow0 = this.create('tr', '', this.shiplist, [], '');
                this.create('td', 'b-field_cell b-field_cell--top', listRow0, [], '');
            }else{
                let listRow1 = this.create('tr', '', this.shiplist, [], '');
                listRow.forEach((v,i) => {
                    let className = 'b-field_cell';
                    if(v == 0) className+= ' b-field_cell--side'
                    if(i == 0) className+= ' b-field_cell--ship_2'
                    if(v >  0) className+= ' b-field_cell--ship b-field_cell--ship_'+v;
                    let cell = this.create('td', className, listRow1, [], '');
                    if(v >  0) this.shipListIndex[v].push(cell)
                    if(v >  0) cell.setAttribute('colspan',v);
                    if(v >  0) cell.setAttribute('title',`${v}-deck`);
                })
            }
        });
        for(let l in this.shipListIndex){
            for(let i in this.shipListIndex[l]){
                let slimIndex = `${l}${i}`;
                let cell = this.shipListIndex[l][i];
                this.shipListSlimm[slimIndex] = cell;
                cell.addEventListener('mouseover', this.hightlightThis.bind(this, slimIndex));
                cell.addEventListener('mouseleave', this.hightlightThis.bind(this, 0));
            }
        }
        [...this.tableColumns, ...this.tableRows].forEach(el => el.addEventListener("animationend", e => e.target.classList.remove('btoomCross') ));
    }

    buildState() {
        for(let x=0; x < this.cols.length; x++) {
            this.state[x] = new Array(this.rows.length).fill(0);
        }
    }

    placeShips() {
       // console.log('placeShips', this.name);
        let minLength = 1;
        let maxLength = this.maxShipLength;
        this.buildState();
        this.fieldShipIndex = {};
        this.fieldShipSlim = {};
        for(let l = maxLength; l >= minLength; l--) {
            this.fieldShipIndex[l]=[];
            for(let i=0; i<maxLength+1-l; i++){
                this.fieldShipIndex[l][i]=[];
                let position = this.findFreeSpace(l);
                let {startx,starty,direction} = position;
                var xmax = (direction) ? startx+2 : startx+l+1;
                var ymax = (direction) ? starty+l+1 : starty+2;
                for(var x =startx-1; x < xmax; x++){
                    for(var y = starty-1; y < ymax; y++){
                        let isShip = ((x>=startx && x<xmax-1) && (y>=starty && y<ymax-1));
                        let state = isShip ? 1 : 3;
                        if(x >= this.cols.length || x < 0 || y >= this.rows.length || y < 0) continue;
                        try {
                            this.state[x][y] = state;
                            this.fieldShipIndex[l][i].push({x,y,isShip,state});
                        } catch (error) {
                            console.warn('fail:',{l, x, y, state})
                        }
                    }
                }
            }
        }
        for(let l in this.fieldShipIndex){
            for(let i in this.fieldShipIndex[l]){
                let slimIndex = `${l}${i}`;
                this.fieldShipSlim[slimIndex] = this.fieldShipIndex[l][i];
            }
        }
        this.percentAlive = 100;
        this.update();
    }

    findShip(fx,fy){
        for(let key in this.fieldShipSlim){
            for(let {x,y,isShip} of this.fieldShipSlim[key]){
                if(x == fx && y == fy && isShip) return key;
            }
        }
        return null;
    }

    findFreeSpace(shipLength){
        let nofreecount = 0, startx=null, starty=null, direction=0;
        let cl = this.cols.length, rl = this.rows.length;
        while(startx == null && starty == null){
            direction = this.getRandomInt(10) % 2;
            let xmax = (direction) ? cl : cl-shipLength;
            let ymax = (direction) ? rl-shipLength : rl;
            let xrnd = this.getRandomInt(xmax);
            let yrnd = this.getRandomInt(ymax);
            let free = true;
            for(let x=xrnd; x < ((direction)?xrnd+1:xrnd+shipLength+1); x++){
                for(let y=yrnd; y < ((direction)?yrnd+shipLength+1:yrnd+1);y++){
                    let cellState = this.state[x][y];
                    if(cellState > 0) free = false;
                }
            }
            if(free){
                startx = xrnd;
                starty = yrnd;
            }else{
                nofreecount++;
            }            
            if(nofreecount > 200) break;
           // console.log(`New place for ${shipLength} length ship found in ${nofreecount} iterations`);
        }
        return {startx,starty,direction};
    }

    hightlightThis(index){
        this.hightlightOne = index;
        this.update();
    }

    hoverHandler(x,y) {
        if(x > -1 && y > -1){
            let index = this.findShip(x,y);
            this.hightlightThis(index);
        }
    }

    btoom(fx,fy) {
        if (!this.enabled) return false;
        if([2,4,5,6].includes(this.state[fx][fy])) return false;
       // console.log('btoom', this.name, fx, fy);
        this.tableRows[fy].classList.add('btoomCross');
        this.tableColumns[fx].classList.add('btoomCross');

        let shipIndex = this.findShip(fx,fy);
        let shipFired = false, final = false;
        if(shipIndex){
            let allShipCells = this.fieldShipSlim[shipIndex];
            let shipCell = allShipCells.find(({x,y}) => fx == x && fy == y);
            let {x,y,isShip, state} = shipCell;
            if(isShip) shipFired = true;
            if(state == 1){
               // console.log('Help! Help! F1 F1 !!!');
                shipCell.state = 5;
            }else{
               // console.log('mimo')
                shipCell.state = 2;
            }
            if(!allShipCells.some(({state}) => state == 1)){
               // console.log('Eating dandelion roots...');
                allShipCells.filter(({isShip}) => isShip).forEach(shipCell => shipCell.state = 6);
                final = true;
            }
            if(shipIndex) this.btoomReserv(fx,fy,final);
        }
        if(!shipFired){
            this.state[fx][fy] = 2;
           // console.log('kill big fish in big water');
            if(this.responseAuto && this.opponent && this.opponent.percentAlive > 0) setTimeout(this.btoomResponse.bind(this), this.responseDelay);
        }
        let obSummary = Object.values(this.fieldShipSlim).reduce((obSummary,allShipCells)=>{
            allShipCells.forEach(({x,y,isShip, state})=>{
                isShip && obSummary.all++;
                isShip && state != 1 && obSummary.ill++;
            });
            return obSummary;
        },{all:0, ill:0});
        let {all, ill} = obSummary;
        this.percentAlive = Math.floor(( (all - ill) / all) * 100);
        this.update();

        // if opponent won the battle
        let oppo = this.opponent;
        if(oppo){
            if(this.percentAlive == 0){
                const indicator = document.querySelector('.i-turn-indicator');
                if (indicator) indicator.innerText = `${oppo.name} wins! 🎉`;
                // alert(`${oppo.name} win!`);
                this.setEnabled(false);
                oppo.setEnabled(false);
                oppo.hidden = false;
                oppo.update();
            } 
        }
        return shipFired;
    }

    btoomReserv(fx,fy,final){
        let shipIndex = this.findShip(fx,fy);
        if(shipIndex){
            let allShipCells = this.fieldShipSlim[shipIndex];
            let reservedCoords = [];
            [-1,1].forEach(dx => [-1,1].forEach(dy => reservedCoords.push({cx: fx+dx, cy: fy+dy})));
            if(final){
                let xall = allShipCells.map(({x}) => x), xmin = Math.min(...xall), xmax = Math.max(...xall);
                let yall = allShipCells.map(({y}) => y), ymin = Math.min(...yall), ymax = Math.max(...yall);
                reservedCoords.push({cx: xmax, cy: fy}, {cx: xmin, cy: fy}, {cx: fx, cy: ymax}, {cx: fx, cy: ymin});
               // console.log(reservedCoords)
            }
            allShipCells.filter(({x,y, isShip}) => !isShip && reservedCoords.some(({cx,cy}) => cx==x && cy==y )).forEach(cell => cell.state = 4)
            Object.values(this.fieldShipSlim)
                .filter((item) => item !== allShipCells)
                .forEach(shipCells => shipCells.filter(({x,y}) => reservedCoords.some(({cx,cy}) => cx==x && cy==y )).forEach(cell => cell.state = 4));
        }
    }

    btoomResponse(){
       // console.log('btoomResponse', this.name);
        let oppo = this.opponent;
        let x = null, y = null;
        let xrnd=0, yrnd=0;
        let burnCells = [];
        let attackCells = [];
        let result = false;
        for(let x=0; x < oppo.cols.length; x++){
            for(let y=0; y < oppo.rows.length; y++){
                if(oppo.state[x][y] == 5){
                    burnCells.push({x,y});
                }
            }
        }
        if(burnCells.length > 0){
            let attackIndex = this.getRandomInt(burnCells.length);
            let attackCellBase = burnCells[attackIndex];
            let {x,y} = attackCellBase;
            [-1,1].forEach(dd => attackCells.push({x,y:y+dd},{y, x:x+dd}));
            attackCells = attackCells.filter(({x,y}) => x >= 0 && y >= 0 && x < this.cols.length && y < this.rows.length).filter(({x,y}) => !this.statesRejectable.includes(oppo.state[x][y]));
           // console.log({attackIndex,attackCellBase, attackCells});
        }
       // console.log({attackCells},x,y)
        if(attackCells.length == 0){
            while(x==null && y==null){
                xrnd = this.getRandomInt(oppo.cols.length);
                yrnd = this.getRandomInt(oppo.rows.length);
                let cellState = oppo.state[xrnd][yrnd];
               // console.log('try add to attackCells',xrnd, yrnd, cellState)
                if(!this.statesRejectable.includes(cellState)){
                    attackCells.push({x: xrnd,y: yrnd});
                    break;
                }
            }
        }
        if(attackCells.length > 0){
            let attackIndex = this.getRandomInt(attackCells.length);
            let attackCell = attackCells[attackIndex];
            let {x,y} = attackCell;
            result = oppo.btoom(x,y);
            if(result){
                if(this.opponent && this.opponent.percentAlive > 0) setTimeout(this.btoomResponse.bind(this), this.responseDelay);
                // if(this.opponent && this.opponent.percentAlive == 0) alert(`${this.name} win!`)
            }
        }
        if(!result && this.onResponseEnd) this.onResponseEnd();
        // console.table(attackCells)
        return result;
    }

    update() {
        for(let l in this.fieldShipIndex){
            for(let i in this.fieldShipIndex[l]){
                for(let j in this.fieldShipIndex[l][i]) {
                    let {x,y,isShip,state} = this.fieldShipIndex[l][i][j];
                    let slimIndex = `${l}${i}`;
                    let isHover = this.hightlightOne == slimIndex;
                    try {
                        if(isShip || true){
                            if(this.state[x][y] == 2 && state == 3) continue;
                            this.state[x][y] = state;
                            if(this.hidden == false) this.cells[y][x].dataset.hover = (isHover) ? 1 : 0;
                        }
                    } catch (error) {}
                }
            }
        }
        for(let x=0; x < this.cols.length; x++){
            for(let y=0; y < this.rows.length; y++){
                let cellState = this.state[x][y];
                if(this.hidden && !this.statesHiddenVisible.includes(cellState)) cellState = 0;
                let cellStateName = this.states[cellState];
                let className = `b-field_cell b-field_cell--${cellStateName}`;
                if([5,6].includes(cellState)) className+= ` b-field_cell--${this.states[1]}`;
                this.cells[y][x].className = className;
            }
        }
        for(let index in this.shipListSlimm){
            if(this.fieldShipSlim[index] === undefined) continue;
            try {
                if(this.hidden == false){
                    this.shipListSlimm[index].dataset.hover = this.hightlightOne == index ? 1 : 0;
                    this.shipListSlimm[index].dataset.btoom = this.fieldShipSlim[index].some(({state}) => state == 5) ? 1 : 0;
                }
                this.shipListSlimm[index].dataset.burned = this.fieldShipSlim[index].some(({state}) => state == 6) ? 1 : 0;
            } catch (error) {
                console.error(error.stack)
                debugger
            }
        }
        this.progress.style.width = `${this.percentAlive}%`;
    }
}

class BattleShipGame {
    constructor(mode, size = 4, player1Name, player2Name = null) {
        const gameContainer = document.querySelector('.b-gameplay');
        Object.assign(gameContainer.dataset, {mode, size, player1Name, player2Name});

        this.mode = mode;
        this.size = size;
        this.player1Name = player1Name;
        this.player2Name = player2Name || "Computer";
        this.gameActive = true;
        console.log('BattleShipGame start',{mode, size, player1Name, player2Name})
        this.initFields({size});
        this.bindEvents();
        this.startGame();
    }

    initFields({size = 4}) {
        let userHidden = false, computerHidden = false;
        let userResponseAuto = false, computerResponseAuto = false;

        switch(this.mode) {
            case 'humanHuman':
                userHidden = true; computerHidden = true;
                userResponseAuto = false; computerResponseAuto = false;
                break;
            case 'humanNPC':
                userHidden = false; computerHidden = true;
                userResponseAuto = false; computerResponseAuto = true; // компьютер отвечает сам
                break;
            case 'npcNPCFog':
                userHidden = true; computerHidden = true;
                userResponseAuto = true; computerResponseAuto = true;
                break;
            case 'npcNPCNoFog':
                userHidden = false; computerHidden = false;
                userResponseAuto = true; computerResponseAuto = true;
                break;
        }

        this.fieldUser = new BattleShipField({
            el: document.querySelector('.i-field--user'),
            name: this.player1Name,
            progress: document.querySelector('.i-progress_user .progress-bar'),
            shiplist: document.querySelector('.i-shiplist-user'),
            hidden: userHidden,
            opponent: null,
            size,
        });
        this.fieldComp = new BattleShipField({
            el: document.querySelector('.i-field--pc'),
            name: (this.mode === 'humanHuman') ? this.player2Name : 'Computer',
            progress: document.querySelector('.i-progress_pc .progress-bar'),
            shiplist: document.querySelector('.i-shiplist-pc'),
            hidden: computerHidden,
            opponent: this.fieldUser,
            size,
        });
        this.fieldUser.opponent = this.fieldComp;
        this.fieldUser.responseAuto = userResponseAuto;
        this.fieldComp.responseAuto = computerResponseAuto;

        document.querySelector('.i-username').innerText = this.player1Name;
        document.querySelector('.i-computername').innerText = (this.mode === 'humanHuman') ? this.player2Name : 'Computer';

        if (this.mode === 'humanHuman') this.setupHumanHuman();
        else if (this.mode === 'humanNPC') this.setupHumanNPC();
        else this.setupNPCvsNPC();
    }

    setupHumanHuman() {
       // console.log('setupHumanHuman');
        let currentTurn = 'user';
        const updateActive = () => {
            this.fieldUser.setEnabled(currentTurn === 'computer');
            this.fieldComp.setEnabled(currentTurn === 'user');
            this.updateTurnIndicator(currentTurn);
        };
        const compOrig = this.fieldComp.btoom.bind(this.fieldComp);
        this.fieldComp.btoom = (x, y) => {
           // console.log('this.fieldComp.btoom', x,y, currentTurn);
            if (currentTurn !== 'user') return false;
            const hit = compOrig(x, y);
            if (!hit) {
                currentTurn = 'computer';
                updateActive();
            } else {
                this.updateTurnIndicator(currentTurn);
            }
            return hit;
        };
        const userOrig = this.fieldUser.btoom.bind(this.fieldUser);
        this.fieldUser.btoom = (x, y) => {
           // console.log('this.fieldUser.btoom', x,y, currentTurn);
            if (currentTurn !== 'computer') return false;
            const hit = userOrig(x, y);
            if (!hit) {
                currentTurn = 'user';
                updateActive();
            } else {
                this.updateTurnIndicator(currentTurn);
            }
            return hit;
        };
        currentTurn = 'user';
        updateActive();
    }

    setupHumanNPC() {
        // Ход всегда у игрока, пока компьютер не промахнётся
        let isPlayerTurn = true;
        // Включаем поле компьютера для выстрелов игрока
        this.fieldComp.setEnabled(true);
        // Поле игрока всегда включено для выстрелов компьютера (через responseAuto)
        this.fieldUser.setEnabled(true);
        // Подписываемся на окончание хода компьютера (когда он промахнулся)
        this.fieldComp.onResponseEnd = () => {
            console.warn('NPC shot failed');
            isPlayerTurn = true;
            this.fieldComp.setEnabled(true);
            this.updateTurnIndicator('player');
            // this.fieldComp.onResponseEnd = null;
        };
        // Переопределяем btoom компьютера, чтобы отслеживать промах игрока
        const compOrig = this.fieldComp.btoom.bind(this.fieldComp);
        this.fieldComp.btoom = (x, y) => {
            if (!isPlayerTurn) return false;
            const hit = compOrig(x, y);
            // console.warn('NPC hit', hit);
            if (!hit) {
                // console.log()
                // Игрок промахнулся – ход переходит компьютеру
                isPlayerTurn = false;
                this.fieldComp.setEnabled(false); // блокируем поле компьютера, пока компьютер ходит
                this.updateTurnIndicator('computer');
                // Компьютер сам начнёт отвечать через responseAuto,
                // а по окончании его хода сработает onResponseEnd
            } else {
                this.updateTurnIndicator('player');
            }
            return hit;
        };
        // Переопределяем btoom на поле игрока, чтобы при промахе передать ход
        // const userOrig = this.fieldUser.btoom.bind(this.fieldUser);
        // this.fieldComp.btoom = (x, y) => {
        //     // if (!isPlayerTurn) return false;
        //     const hit = userOrig(x, y);
        //    // console.log('this.fieldUser.btoom', {x,y,hit});
        //     // if (!hit) {
        //     //     // currentTurn = 'user';
        //     //     // updateActive();
        //     // } else {
        //     //     this.updateTurnIndicator('user');
        //     // }
        //     return hit;
        // }

        isPlayerTurn = true;
        // this.updateTurnIndicator('player');
        setTimeout(() => this.updateTurnIndicator('player'), 0);
    }

    setupNPCvsNPC() {
        this.fieldUser.setEnabled(true);
        this.fieldComp.setEnabled(true);
        this.updateTurnIndicator('auto');
        setTimeout(() => {
            if (this.fieldUser.percentAlive > 0 && this.fieldComp.percentAlive > 0)
                this.fieldUser.btoomResponse();
        }, 1000);
    }

    updateTurnIndicator(turn) {
        const ind = document.querySelector('.i-turn-indicator');
       console.log('updateTurnIndicator',{turn, ind});
        if (!ind) return;
        if (this.mode === 'humanHuman') {
            const who = turn === 'user' ? this.player1Name : this.player2Name;
            ind.innerText = `${who}'s turn - click on opponent's field`;
        } else if (this.mode === 'humanNPC') {
            ind.innerText = turn === 'player' ? "Your turn - click on computer's field" : "Computer's turn...";
        } else {
            ind.innerText = "Auto battle in progress...";
        }
    }

    bindEvents() {
        document.querySelector('.i-place').addEventListener('click', () => {
            if (!this.gameActive) return;
            this.fieldUser.placeShips();
            this.fieldComp.placeShips();
        });
        document.querySelector('.i-reset').addEventListener('click', () => this.resetGame());
        document.querySelector('.i-drop').addEventListener('click', () => window.location.reload());
        // i-drop
    }

    startGame() {
        this.fieldUser.placeShips();
        this.fieldComp.placeShips();
    }

    resetGame() {
        // Удаляем старые слушатели с кнопок (например, клонируем кнопки)
        const placeBtn = document.querySelector('.i-place');
        const resetBtn = document.querySelector('.i-reset');
        const newPlace = placeBtn.cloneNode(true);
        const newReset = resetBtn.cloneNode(true);
        placeBtn.parentNode.replaceChild(newPlace, placeBtn);
        resetBtn.parentNode.replaceChild(newReset, resetBtn);
        
        // Очищаем таблицы и прогресс-бары
        document.querySelector('.i-field--user').innerHTML = '';
        document.querySelector('.i-field--pc').innerHTML = '';
        document.querySelector('.i-shiplist-user').innerHTML = '';
        document.querySelector('.i-shiplist-pc').innerHTML = '';
        document.querySelector('.i-progress_user .progress-bar').style.width = '100%';
        document.querySelector('.i-progress_pc .progress-bar').style.width = '100%';
        
        // Создаём новую игру
        window.game = new BattleShipGame(this.mode, this.size, this.player1Name, this.player2Name);
    }
}

document.addEventListener('DOMContentLoaded', function() {
    const startScreen = document.querySelector('.start-screen');
    const gameContainer = document.querySelector('.b-gameplay');
    const startForm = document.getElementById('start-form');
    startForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const player1 = document.getElementById('username').value.trim() || "Captain";
        const mode = document.querySelector('input[name="gameMode"]:checked').value;
        const size = document.querySelector('input[name="fieldSize"]:checked').value;
        let player2 = null;
        if (mode === 'humanHuman') player2 = document.getElementById('username2').value.trim() || "Commander";
        startScreen.classList.add('d-none');
        gameContainer.classList.remove('d-none');
        window.game = new BattleShipGame(mode, size, player1, player2);
    });

    // for debug autostart
    // window.game = new BattleShipGame('npcNPCNoFog', 6, "Jack sparrow", "Sponge Bob");
    // window.game.fieldComp.responseDelay = 25;
    // window.game.fieldUser.responseDelay = 25;
    // startScreen.classList.add('d-none');
    // gameContainer.classList.remove('d-none');

});