class BattleEngine
{
    create(tagName, className = null, parent = null, children = [], innerHTML = null)
    {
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

class BattleShipGame
{
    fieldUser;
    fieldComp;
    constructor()
    {
        this.fieldUser = new BattleShipField({
            el: document.querySelector('.i-field--user'),
            name: 'You',
            progress: document.querySelector('.i-progress_user .progress-bar'),
            shiplist: document.querySelector('.i-shiplist-user'),
        });
        this.fieldComp = new BattleShipField({
            el: document.querySelector('.i-field--pc'),
            name: 'NPC',
            progress: document.querySelector('.i-progress_pc .progress-bar'),
            shiplist: document.querySelector('.i-shiplist-pc'),
            hidden: false,
            opponent: this.fieldUser,
        });
        this.fieldUser.opponent = this.fieldComp;

        this.fieldUser.responseAuto = true;
        this.fieldComp.responseAuto = true;
        // link opponents
        // this.fieldComp.opponent =
        this.bind();
    }

    bind()
    {
        document.querySelector('.i-place').addEventListener('click',(function(){
            this.fieldUser.placeShips();
            this.fieldComp.placeShips();
            console.log(this)
        }).bind(this))
    }
}

class BattleShipField extends BattleEngine
{
    el;
    hidden = false;
    shiplist;
    progress;
    opponent;
    name = 'BattleShipField';
    cols = ['a','b','c','d','e','f','g','h','i','j','k','l','m','n'];
    rows = [1,2,3,4,5,6,7,8,9,10,11,12,13,14];
    tableColumns = [];
    tableRows = [];
    maxShipLength = 5;
    states = [
        'available', // 0
        'ship',      // 1
        'btoom',     // 2
        'reserv',    // 3
        'reserved',  // 4
        'burn',      // 5
        'overburned',// 6
        'shiphover', // 7 ?
    ];
    statesRejectable = [2,4,5,6];
    statesHiddenVisible = [2,4,5,6];
    cells = []; // [y, x]
    state = []; // [x, y] => state [0: empty, 1: ship, 2: btoom, 3: reserv, 4: reserved, 5: burn, 6: overbuned ]
    shipListIndex = {};
    shipListSlimm = {};
    fieldShipIndex = {};
    fieldShipSlim = {};
    hightlightOne = 0; // index of ship in this.shipListSlimm
    percentAlive = 100;
    responseDelay = 600;
    responseAuto = false;
    btoomHandler = ()=>{};

    constructor({el, progress, shiplist, hidden = false, opponent = null, name='BattleShipField'})
    {
        super(...arguments)
        this.el = el;
        this.name = name;
        this.shiplist = shiplist;
        this.progress = progress;
        this.hidden = hidden;
        this.opponent = opponent;
        
        this.buildField();
        this.buildState();
        this.placeShips();
        // this.state[0].unshift(0,1,2,3,4,5,6);
        this.update();
    }

    buildField()
    {
        let elColGroup = this.create('colgroup', null, this.el);//<colgroup>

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
                elCell.addEventListener('click', this.btoom.bind(this, j, i));
                elCell.addEventListener('mouseover', this.hoverHandler.bind(this, j, i));
                elCell.addEventListener('mouseleave', this.hoverHandler.bind(this, null, null));
            });
            this.tableRows.push(elRow);
        });

        // b-shiplist
        for(let l = this.maxShipLength; l > 0; l--){
            // this.shipListIndex[l] = new Array(4-l+1);
            this.shipListIndex[l] = new Array();
        }

        let listRows = [
            [],
            [0,4,0,2,0,2,0,1,0,1,0,0,0,0,0,0],
            [],
            [0,3,0,3,0,2,0,1,0,1],
        ];
        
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
                    if(v >  0) cell.setAttribute('colspan',v);
                    if(v >  0) this.shipListIndex[v].push(cell)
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

        // bind btoomCross animation
        [...this.tableColumns, ...this.tableRows].forEach(el => el.addEventListener("animationend", e => e.target.classList.remove('btoomCross') ))

    }

    buildState()
    {
        for(let x=0; x < this.cols.length; x++)
        {
            this.state[x] = new Array(this.rows.length).fill(0);
        }
    }

    placeShips()
    {
        console.log('placeShips')
        let minLength = 1;
        let maxLength = this.maxShipLength;
        this.buildState();

        for(let l = maxLength; l >= minLength; l--)
        {
            this.fieldShipIndex[l]=[];
            for(let i=0; i<maxLength+1-l; i++){
                // var $listitem = $slist.find('.b-field_cell[data-for="'+l+''+i+'"]');
                this.fieldShipIndex[l][i]=[];
                let position = this.findFreeSpace(l);
                let {startx,starty,direction} = position;

                var xmax = (direction) ? startx+2 : startx+l+1;
                var ymax = (direction) ? starty+l+1 : starty+2;

                for(var x =startx-1; x < xmax; x++){
                    for(var y = starty-1; y < ymax; y++){
                        let isShip = ((x>=startx && x<xmax-1) && (y>=starty && y<ymax-1));
                        let state = isShip ? 1 : 3; // ship or reserv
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
        // slim this index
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
            direction = this.getRandomInt(10) % 2; // 0:hor 1:ver
            let xmax = (direction) ? cl : cl-shipLength;
            let ymax = (direction) ? rl-shipLength : rl;
            let xrnd = this.getRandomInt(xmax);
            let yrnd = this.getRandomInt(ymax);

            let free = true;

            for(let x=xrnd; x < ((direction)?xrnd+1:xrnd+shipLength+1); x++){
                for(let y=yrnd; y < ((direction)?yrnd+shipLength+1:yrnd+1);y++){
                    // var $cell = $field.find('.b-field_cell[data-addr="'+x+'.'+y+'"]');
                    let cellState = this.state[x][y];
                    if(cellState > 0) free = false;
                }
            }

            if(free){
                startx = xrnd;//getRandomInt(xmax);
                starty = yrnd;//getRandomInt(ymax);
            }else{
                nofreecount++;
            }            

            if(nofreecount > 200) break;
            console.log(`New place for ${shipLength} length ship found in ${nofreecount} iterations`);

        }
        
        return {startx,starty,direction};

    }

    hightlightThis(index){
        // console.log(`hightlightThis(${index})`)
        this.hightlightOne = index;
        this.update();
    }

    hoverHandler(x,y)
    {
        if(x > -1 && y > -1){
            let index = this.findShip(x,y);
            this.hightlightThis(index);
        }
    }

    btoom(fx,fy)
    {
        if([2,4,5,6].includes(this.state[fx][fy])) return false;
        console.log('btoom',fx,fy);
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
                console.log('Help! Help! F1 F1 !!!');
                shipCell.state = 5; // status:burn
            }else{
                console.log('mimo')
                shipCell.state = 2;
            }
            // else{
            //     console.log('kill big fish in big water');
            //     if(this.hidden) this.btoomResponse();
            // }
            // check if all cell burns
            if(!allShipCells.some(({state}) => state == 1)){
                console.log('Eating dandelion roots...');
                allShipCells.filter(({isShip}) => isShip).forEach(shipCell => shipCell.state = 6);
                final = true;
            }
            if(shipIndex) this.btoomReserv(fx,fy,final);
        }
        if(!shipFired){
            this.state[fx][fy] = 2; // status:btoom
            console.log('kill big fish in big water');
            if(this.responseAuto && this.opponent && this.opponent.percentAlive > 0) setTimeout(this.btoomResponse.bind(this), this.responseDelay);
        }
        // recount percent of alive boxes
        let obSummary = Object.values(this.fieldShipSlim).reduce((obSummary,allShipCells)=>{
            allShipCells.forEach(({x,y,isShip, state})=>{
                isShip && obSummary.all++;
                isShip && state != 1 && obSummary.ill++;
            });
            return obSummary;
        },{all:0, ill:0});
        let {all, ill} = obSummary;
        this.percentAlive = Math.floor(( (all - ill) / all) * 100);

        
        // update
        this.update();
        return shipFired;
    }

    btoomReserv(fx,fy,final){
        // mark corners
        let shipIndex = this.findShip(fx,fy);
        if(shipIndex){
            let allShipCells = this.fieldShipSlim[shipIndex];
            let reservedCoords = [];
            // corners
            [-1,1].forEach(dx => [-1,1].forEach(dy => reservedCoords.push({cx: fx+dx, cy: fy+dy})));
            if(final){
                let xall = allShipCells.map(({x}) => x), xmin = Math.min(...xall), xmax = Math.max(...xall);
                let yall = allShipCells.map(({y}) => y), ymin = Math.min(...yall), ymax = Math.max(...yall);
                // reservedCoords.push({x: xmin, y: ymin}, {x: xmin, y: ymax}, {x: xmax, y: ymin}, {x: xmax, y: ymax}, )
                reservedCoords.push({cx: xmax, cy: fy}, {cx: xmin, cy: fy}, {cx: fx, cy: ymax}, {cx: fx, cy: ymin}, )
                console.log(reservedCoords)
                // [-1,1].forEach(d => reservedCoords.push({cx: fx+d, cy: fy}, {cx: fx, cy: fy+d}));
            }
            // corners of current ship
            allShipCells.filter(({x,y, isShip}) => !isShip && reservedCoords.some(({cx,cy}) => cx==x && cy==y )).forEach(cell => cell.state = 4)
            // if conner intersect with other ships
            Object.values(this.fieldShipSlim)
                .filter((item) => item !== allShipCells)
                .forEach(shipCells => shipCells.filter(({x,y}) => reservedCoords.some(({cx,cy}) => cx==x && cy==y )).forEach(cell => cell.state = 4));
        }
    }

    btoomResponse(){
        console.log('btoomResponse');
        let oppo = this.opponent;
        let x = null, y = null;
        let xrnd=0, yrnd=0;
        let burnCells = []; // {x,y}
        let attackCells = [];
        let result = false;
        // find semialive cells, status 5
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
            // exclude field borders
            attackCells = attackCells.filter(({x,y}) => x >= 0 && y >= 0 && x < this.cols.length && y < this.rows.length).filter(({x,y}) => !this.statesRejectable.includes(oppo.state[x][y]));

            console.log({attackIndex,attackCellBase, attackCells});
            // [-1,1].forEach(dx => [-1,1].forEach(dy => reservedCoords.push({cx: fx+dx, cy: fy+dy})));
        }
        // maybe random cell
        console.log({attackCells},x,y)
        if(attackCells.length == 0){
            while(x==null && y==null){
                xrnd = this.getRandomInt(oppo.cols.length);
                yrnd = this.getRandomInt(oppo.rows.length);
                let cellState = oppo.state[xrnd][yrnd];
                console.log('try add to attackCells',xrnd, yrnd, cellState)
                if(!this.statesRejectable.includes(cellState)){ // not btoom, burn, reserv, 
                    // [x,y] = [xrnd, yrnd];
                    attackCells.push({x: xrnd,y: yrnd});
                    break;
                }
            }
        }
        // hit it
        if(attackCells.length > 0){
            let attackIndex = this.getRandomInt(attackCells.length);
            let attackCell = attackCells[attackIndex];
            let {x,y} = attackCell;
            result = oppo.btoom(x,y);
            if(result){
                if(this.opponent && this.opponent.percentAlive > 0) setTimeout(this.btoomResponse.bind(this), this.responseDelay);
                if(this.opponent && this.opponent.percentAlive == 0) alert(`${this.name} win!`)
            }
        }
        // console.table(burnCells)
        console.table(attackCells)
        return result;
    }

    update()
    {
        // redeclare ship status
        for(let l in this.fieldShipIndex){
            for(let i in this.fieldShipIndex[l]){
                for(let j in this.fieldShipIndex[l][i])
                {
                    let {x,y,isShip,state} = this.fieldShipIndex[l][i][j];
                    let slimIndex = `${l}${i}`;
                    let isHover = this.hightlightOne == slimIndex;
                    try {
                        if(isShip || true){
                            // console.log({l,i,x,y,isShip,state})
                            // If cell was fired, can not be reserved
                            if(this.state[x][y] == 2 && state == 3) continue;
                            //
                            this.state[x][y] = state;
                            if(this.hidden == false) this.cells[y][x].dataset.hover = (isHover) ? 1 : 0;
                        }
                    } catch (error) {
                        // debugger
                    }
                }
            }
        }
        // this.fieldShipIndex.forEach((group, l) => group.forEach((ship, i) => console.log(arguments)))
        // main field
        for(let x=0; x < this.cols.length; x++){
            for(let y=0; y < this.rows.length; y++){
                let cellState = this.state[x][y];
                if(this.hidden && !this.statesHiddenVisible.includes(cellState)) cellState = 0;

                let cellStateName = this.states[cellState];
                let className = `b-field_cell b-field_cell--${cellStateName}`;
                if([5,6].includes(cellState)) className+= ` b-field_cell--${this.states[1]}`; // it still ship
                this.cells[y][x].className = className;
            }
        }
        // list field
        for(let index in this.shipListSlimm){
            // b-field_cell--btoom
            if(this.hidden == false){
                this.shipListSlimm[index].dataset.hover = this.hightlightOne == index ? 1 : 0;
                this.shipListSlimm[index].dataset.btoom = this.fieldShipSlim[index].some(({state}) => state == 5) ? 1 : 0; // hasBtoom
            }
            this.shipListSlimm[index].dataset.burned = this.fieldShipSlim[index].some(({state}) => state == 6) ? 1 : 0; // overburned
        }
        // progressbar
        this.progress.style.width = `${this.percentAlive}%`;
        // console.log(this)
    }
}

class BattleShip {
    constructor()
    {
        
    }
}

var buildFields = function(){}
var getRandomInt = function(max) {
    return Math.floor(Math.random() * Math.floor(max));
}
let findFreeSpace = function($field,shipLength){

}

var placeShips = function(){

}

var btoomHandler = function(e){}

var btoom = function($cell){}

var btoomReserv = function($cell,final = false){}

var btoomResponse = function(){}

document.addEventListener('DOMContentLoaded', function(){
    window.game = new BattleShipGame();
    console.log(game)
})