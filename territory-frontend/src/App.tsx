import { useState, useEffect } from 'react'
import './App.css'

const MAP_SIZE = 10

interface Cell {
  owner: string
  capturedAt: number
  x: number
  y: number
  isHazard: boolean
  hazardRevealed: boolean
  isEnemy: boolean
  enemyHealth: number
  enemyMaxHealth: number
  isBlocked: boolean // Блокировка от окружения
}

interface GameStats {
  level: number
  winner: string | null
  gameOver: boolean
  playerCells: number
  botCells: number
  emptyCells: number
}

interface Weapon {
  id: string
  name: string
  price: number
  damage: number
  radius: number
  icon: string
  description: string
}

function App() {
  const [grid, setGrid] = useState<Cell[][]>([])
  const [loading, setLoading] = useState(false)
  const [account, setAccount] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [gold, setGold] = useState(100)
  const [botGold, setBotGold] = useState(100)
  const [turn, setTurn] = useState(0)
  const [selectedCell, setSelectedCell] = useState<{x: number, y: number} | null>(null)
  const [showShop, setShowShop] = useState(false)
  const [equippedWeapon, setEquippedWeapon] = useState<Weapon | null>(null)
  const [activeBots, setActiveBots] = useState(1)
  const [botWeapons, setBotWeapons] = useState<{[key: string]: Weapon | null}>({})  // ← ДОБАВЬ ЭТУ СТРОКУ
  const [stats, setStats] = useState<GameStats>({
    level: 1,
    winner: null,
    gameOver: false,
    playerCells: 0,
    botCells: 0,
    emptyCells: MAP_SIZE * MAP_SIZE
  })

  // Обновленный массив weapons с увеличенными ценами
  const weapons: Weapon[] = [
    { id: 'knife', name: '🔪 Knife', price: 80, damage: 2, radius: 0, icon: '🔪', description: '2 damage per attack' },
    { id: 'pistol', name: '🔫 Pistol', price: 200, damage: 4, radius: 0, icon: '🔫', description: '4 damage per attack' },
    { id: 'rifle', name: '🔫 Rifle', price: 400, damage: 7, radius: 0, icon: '🔫', description: '7 damage per attack' },
    { id: 'shotgun', name: '💥 Shotgun', price: 700, damage: 5, radius: 1, icon: '💥', description: '5 damage to 3x3 area' },
    { id: 'grenade', name: '💣 Grenade Launcher', price: 1100, damage: 8, radius: 1, icon: '💣', description: '8 damage to 3x3 area' },
    { id: 'nuke', name: '☢️ Nuclear Bomb', price: 3000, damage: 50, radius: 2, icon: '☢️', description: '50 damage to 5x5 area' }
  ]

  useEffect(() => {
    initGame()
    checkConnection()
  }, [])

  const initGame = () => {
    const newGrid: Cell[][] = []
    const currentSize = Math.min(MAP_SIZE + Math.floor(stats.level / 3), 15)
    const hazardCount = Math.floor(currentSize * currentSize * (0.12 + stats.level * 0.03))
    const enemyCount = Math.floor(currentSize * currentSize * (0.08 + stats.level * 0.02))
    // Увеличиваем количество ботов каждые 2 уровня, минимум 1
    const botCount = Math.min(1 + Math.floor((stats.level - 1) / 2), 5)
    
    setActiveBots(botCount)
    
    // Сохраняем оружие ботов с предыдущего уровня
    const previousBotWeapons = { ...botWeapons }
    
    for (let i = 0; i < currentSize; i++) {
      newGrid[i] = []
      for (let j = 0; j < currentSize; j++) {
        newGrid[i][j] = {
          owner: '0x0000',
          capturedAt: 0,
          x: i,
          y: j,
          isHazard: false,
          hazardRevealed: false,
          isEnemy: false,
          enemyHealth: 0,
          enemyMaxHealth: 0,
          isBlocked: false
        }
      }
    }
    
    // Размещаем опасные зоны
    let hazardsPlaced = 0
    while (hazardsPlaced < hazardCount) {
      const x = Math.floor(Math.random() * currentSize)
      const y = Math.floor(Math.random() * currentSize)
      if (!newGrid[x][y].isHazard && !newGrid[x][y].isEnemy) {
        newGrid[x][y].isHazard = true
        newGrid[x][y].hazardRevealed = false
        hazardsPlaced++
      }
    }
    
    // Размещаем врагов с увеличенной мощностью
    let enemiesPlaced = 0
    while (enemiesPlaced < enemyCount) {
      const x = Math.floor(Math.random() * currentSize)
      const y = Math.floor(Math.random() * currentSize)
      if (!newGrid[x][y].isHazard && !newGrid[x][y].isEnemy) {
        const enemyLevel = Math.floor(Math.random() * 3) + 1 + Math.floor(stats.level / 1.5)
        newGrid[x][y].isEnemy = true
        newGrid[x][y].enemyHealth = 3 + (enemyLevel * 2) + stats.level
        newGrid[x][y].enemyMaxHealth = newGrid[x][y].enemyHealth
        enemiesPlaced++
      }
    }
    
    // Размещаем ботов (главный бот всегда есть)
    // Главный бот BOT
    let mainBotPlaced = false
    for (let i = 0; i < currentSize && !mainBotPlaced; i++) {
      for (let j = 0; j < currentSize && !mainBotPlaced; j++) {
        if (newGrid[i][j].owner === '0x0000' && !newGrid[i][j].isHazard && !newGrid[i][j].isEnemy) {
          newGrid[i][j].owner = 'BOT'
          mainBotPlaced = true
        }
      }
    }
    
    // Размещаем дополнительных ботов (от BOT_2 до BOT_N)
    for (let b = 2; b <= botCount; b++) {
      let placed = false
      let attempts = 0
      while (!placed && attempts < 200) {
        const x = Math.floor(Math.random() * currentSize)
        const y = Math.floor(Math.random() * currentSize)
        if (newGrid[x][y].owner === '0x0000' && !newGrid[x][y].isHazard && !newGrid[x][y].isEnemy) {
          const botId = `BOT_${b}`
          newGrid[x][y].owner = botId
          placed = true
        }
        attempts++
      }
    }
    
    setGrid(newGrid)
    setGold(100 + stats.level * 50)
    setBotGold(100 + stats.level * 50)
    setTurn(0)
    setSelectedCell(null)
    
    // Сохраняем оружие ботов с предыдущего уровня для существующих ботов
    const newBotWeapons: {[key: string]: Weapon | null} = {}
    for (let b = 1; b <= botCount; b++) {
      const botId = b === 1 ? 'BOT' : `BOT_${b}`
      // Если у бота было оружие на прошлом уровне - сохраняем
      if (previousBotWeapons[botId]) {
        newBotWeapons[botId] = previousBotWeapons[botId]
      } else {
        newBotWeapons[botId] = null
      }
    }
    setBotWeapons(newBotWeapons)
    
    setStats({
      level: stats.level,
      winner: null,
      gameOver: false,
      playerCells: 0,
      botCells: 0,
      emptyCells: currentSize * currentSize
    })
    setMessage(`Level ${stats.level} started! Map: ${currentSize}x${currentSize}, Zombies: ${botCount}, Enemy power: +${stats.level}`)
  }

  const checkConnection = async () => {
    if (window.keplr) {
      try {
        const key = await window.keplr.getKey("territory-1")
        if (key) {
          setAccount(key.bech32Address)
        }
      } catch (e) {
        console.log('Not connected')
      }
    }
  }

  const connectWallet = async () => {
    if (!window.keplr) {
      setMessage('Please install Keplr wallet')
      return
    }

    try {
      await window.keplr.experimentalSuggestChain({
        chainId: "territory-1",
        chainName: 'Territory Wars',
        rpc: 'http://localhost:26657',
        rest: 'http://localhost:1317',
        bip44: { coinType: 118 },
        bech32Config: {
          bech32PrefixAccAddr: 'init',
          bech32PrefixAccPub: 'initpub',
          bech32PrefixValAddr: 'initvaloper',
          bech32PrefixValPub: 'initvaloperpub',
          bech32PrefixConsAddr: 'initvalcons',
          bech32PrefixConsPub: 'initvalconspub',
        },
        currencies: [{ coinDenom: 'MIN', coinMinimalDenom: 'umin', coinDecimals: 6 }],
        feeCurrencies: [{
          coinDenom: 'MIN',
          coinMinimalDenom: 'umin',
          coinDecimals: 6,
          gasPriceStep: { low: 0.015, average: 0.025, high: 0.04 }
        }],
        stakeCurrency: { coinDenom: 'MIN', coinMinimalDenom: 'umin', coinDecimals: 6 },
      })
      
      await window.keplr.enable("territory-1")
      const key = await window.keplr.getKey("territory-1")
      setAccount(key.bech32Address)
      setMessage('Wallet connected!')
    } catch (error) {
      console.error(error)
      setMessage('Failed to connect')
    }
  }

  const isSurrounded = (x: number, y: number, currentGrid: Cell[][], owner: string, forEnemy: boolean = false): boolean => {
    const directions = [[-1,0],[1,0],[0,-1],[0,1]]
    let surroundedCount = 0
    
    for (const [dx, dy] of directions) {
      const nx = x + dx
      const ny = y + dy
      if (nx >= 0 && nx < currentGrid.length && ny >= 0 && ny < currentGrid.length) {
        if (currentGrid[nx][ny].owner === owner) {
          surroundedCount++
        }
      }
    }
    
    if (forEnemy) {
      return surroundedCount >= 3
    }
    return surroundedCount === 4
  }

  // Улучшенный ИИ: блокировка окружения и захват ценных клеток
  const getStrategicCell = (currentGrid: Cell[][], botOwner: string): {x: number, y: number} | null => {
    const size = currentGrid.length
    
    // 1. Найти клетки, где бота могут окружить
    for (let i = 0; i < size; i++) {
      for (let j = 0; j < size; j++) {
        if (currentGrid[i][j].owner === botOwner) {
          const surroundingEnemy = getSurroundingEnemyCount(i, j, currentGrid, account)
          if (surroundingEnemy >= 2) {
            // Заблокировать опасную клетку
            const directions = [[-1,0],[1,0],[0,-1],[0,1]]
            for (const [dx, dy] of directions) {
              const nx = i + dx
              const ny = j + dy
              if (nx >= 0 && nx < size && ny >= 0 && ny < size && currentGrid[nx][ny].owner === '0x0000') {
                return {x: nx, y: ny}
              }
            }
          }
        }
      }
    }
    
    // 2. Найти клетки с врагами для атаки
    for (let i = 0; i < size; i++) {
      for (let j = 0; j < size; j++) {
        if (currentGrid[i][j].isEnemy && currentGrid[i][j].enemyHealth > 0) {
          return {x: i, y: j}
        }
      }
    }
    
    // 3. Найти ценные клетки (рядом с врагами или опасностями)
    let bestCell = null
    let bestScore = -1
    for (let i = 0; i < size; i++) {
      for (let j = 0; j < size; j++) {
        if (currentGrid[i][j].owner === '0x0000' && !currentGrid[i][j].isEnemy) {
          let score = 0
          const directions = [[-1,0],[1,0],[0,-1],[0,1]]
          for (const [dx, dy] of directions) {
            const nx = i + dx
            const ny = j + dy
            if (nx >= 0 && nx < size && ny >= 0 && ny < size) {
              if (currentGrid[nx][ny].isEnemy) score += 10
              if (currentGrid[nx][ny].isHazard) score += 5
              if (currentGrid[nx][ny].owner === account) score += 3
            }
          }
          if (score > bestScore) {
            bestScore = score
            bestCell = {x: i, y: j}
          }
        }
      }
    }
    
    return bestCell
  }

  const getSurroundingEnemyCount = (x: number, y: number, currentGrid: Cell[][], enemyOwner: string): number => {
    const directions = [[-1,0],[1,0],[0,-1],[0,1]]
    let count = 0
    for (const [dx, dy] of directions) {
      const nx = x + dx
      const ny = y + dy
      if (nx >= 0 && nx < currentGrid.length && ny >= 0 && ny < currentGrid.length) {
        if (currentGrid[nx][ny].owner === enemyOwner) count++
      }
    }
    return count
  }

  const getSurroundedEnemyCells = (currentGrid: Cell[][], attacker: string, defender: string): {x: number, y: number}[] => {
    const surrounded: {x: number, y: number}[] = []
    const size = currentGrid.length
    for (let i = 0; i < size; i++) {
      for (let j = 0; j < size; j++) {
        if (currentGrid[i][j].owner === defender) {
          if (isSurrounded(i, j, currentGrid, attacker)) {
            surrounded.push({x: i, y: j})
          }
        }
      }
    }
    return surrounded
  }

  const applyEnemyDamage = (currentGrid: Cell[][], currentGold: number, currentBotGold: number) => {
    let newGold = currentGold
    let newBotGold = currentBotGold
    
    for (let i = 0; i < currentGrid.length; i++) {
      for (let j = 0; j < currentGrid.length; j++) {
        if (currentGrid[i][j].isEnemy && currentGrid[i][j].enemyHealth > 0) {
          if (currentGrid[i][j].owner === account) {
            newGold -= 3
          } else if (currentGrid[i][j].owner?.startsWith('BOT')) {
            newBotGold -= 3
          }
        }
      }
    }
    return { newGold, newBotGold }
  }

  const checkGameOver = (currentGrid: Cell[][]): boolean => {
    for (let i = 0; i < currentGrid.length; i++) {
      for (let j = 0; j < currentGrid.length; j++) {
        if (currentGrid[i][j].owner === '0x0000') {
          return false
        }
      }
    }
    return true
  }

  const getCounts = (currentGrid: Cell[][]) => {
    let playerCells = 0
    let botCells = 0
    let emptyCells = 0
    
    for (let i = 0; i < currentGrid.length; i++) {
      for (let j = 0; j < currentGrid.length; j++) {
        if (currentGrid[i][j]?.owner === account) playerCells++
        else if (currentGrid[i][j]?.owner?.startsWith('BOT')) botCells++
        else if (currentGrid[i][j]?.owner === '0x0000') emptyCells++
      }
    }
    
    return { playerCells, botCells, emptyCells }
  }

  const forceEndRound = () => {
    if (stats.gameOver) return
    
    const counts = getCounts(grid)
    let enemyPenalty = 0
    for (let i = 0; i < grid.length; i++) {
      for (let j = 0; j < grid.length; j++) {
        if (grid[i][j].isEnemy && grid[i][j].enemyHealth > 0) {
          enemyPenalty += 10
        }
      }
    }
    
    const finalGold = Math.max(0, gold - enemyPenalty)
    const finalBotGold = Math.max(0, botGold - enemyPenalty)
    
    setGold(finalGold)
    setBotGold(finalBotGold)
    
    const winner = counts.playerCells > counts.botCells ? 'Player' : (counts.botCells > counts.playerCells ? 'Zombies' : 'Tie')
    
    setStats({
      ...stats,
      gameOver: true,
      winner: winner,
      playerCells: counts.playerCells,
      botCells: counts.botCells,
      emptyCells: counts.emptyCells
    })
    setMessage(`🏆 GAME OVER! Winner: ${winner}! Player: ${counts.playerCells} cells, Zombies: ${counts.botCells} cells | Undefeated enemies penalty: -${enemyPenalty} gold`)
  }

    // Атака с оружием
    const attackWithWeapon = (x: number, y: number, currentGrid: Cell[][], attacker: string, weapon: Weapon | null): { newGrid: Cell[][], goldEarned: number, message: string } => {
      let newGrid = [...currentGrid.map(row => [...row])]
      let totalGoldEarned = 0
      let message = ""
      
      const size = newGrid.length
      const radius = weapon?.radius || 0
      const damage = weapon?.damage || 1
      
      // Атака по площади
      for (let dx = -radius; dx <= radius; dx++) {
        for (let dy = -radius; dy <= radius; dy++) {
          const nx = x + dx
          const ny = y + dy
          if (nx >= 0 && nx < size && ny >= 0 && ny < size) {
            const cell = newGrid[nx][ny]
            if (cell.isEnemy && cell.enemyHealth > 0) {
              cell.enemyHealth -= damage
              if (cell.enemyHealth <= 0) {
                cell.isEnemy = false
                cell.enemyHealth = 0
                cell.owner = attacker
                totalGoldEarned += 50
                message += ` 🎉 Defeated enemy at (${nx},${ny})! +50 gold!`
              } else {
                message += ` ⚔️ Hit enemy at (${nx},${ny})! Health: ${cell.enemyHealth}/${cell.enemyMaxHealth}`
              }
            }
          }
        }
      }
      
      return { newGrid, goldEarned: totalGoldEarned, message }
    }

    // Покупка оружия
    const buyWeapon = (weapon: Weapon) => {
      if (gold >= weapon.price) {
        setGold(gold - weapon.price)
        setEquippedWeapon(weapon)
        setMessage(`🛒 Purchased ${weapon.name}! ${weapon.description}`)
        setShowShop(false)
      } else {
        setMessage(`❌ Not enough gold! Need ${weapon.price} gold`)
      }
    }

    // Функция для бота - покупка оружия
    const botBuyWeapon = (botId: string, currentBotGold: number, botCurrentWeapon: Weapon | null): { newWeapon: Weapon | null, newGold: number, message: string } => {
      const affordableWeapons = weapons.filter(w => w.price <= currentBotGold)
      if (affordableWeapons.length === 0) return { newWeapon: botCurrentWeapon, newGold: currentBotGold, message: "" }
      
      const bestWeapon = affordableWeapons.reduce((prev, curr) => (prev.price > curr.price ? prev : curr))
      
      if (botCurrentWeapon && botCurrentWeapon.price >= bestWeapon.price) {
        return { newWeapon: botCurrentWeapon, newGold: currentBotGold, message: "" }
      }
      
      if (Math.random() < 0.3 && bestWeapon.price > 0) {
        return { 
          newWeapon: bestWeapon, 
          newGold: currentBotGold - bestWeapon.price, 
          message: ` 🧟 ${botId} bought ${bestWeapon.name}!` 
        }
      }
      
      return { newWeapon: botCurrentWeapon, newGold: currentBotGold, message: "" }
    }

    // Ход бота
    const botMove = (currentGrid: Cell[][], botId: string, botWeapon: Weapon | null, currentBotGold: number): { newGrid: Cell[][], goldEarned: number, newBotGold: number, newWeapon: Weapon | null, message: string } => {
      let newGrid = [...currentGrid.map(row => [...row])]
      let totalBotGold = 0
      let lastMessage = ""
      let newWeapon = botWeapon
      let updatedBotGold = currentBotGold
      const currentSize = newGrid.length
      
      // Сначала бот может купить оружие
      const buyResult = botBuyWeapon(botId, updatedBotGold, botWeapon)
      if (buyResult.newWeapon !== botWeapon) {
        newWeapon = buyResult.newWeapon
        updatedBotGold = buyResult.newGold
        lastMessage += buyResult.message
      }
      
      // 1. Проверяем окруженные клетки игрока
      const surroundedPlayerCells = getSurroundedEnemyCells(newGrid, botId, account)
      for (const cell of surroundedPlayerCells) {
        newGrid[cell.x][cell.y].owner = botId
        totalBotGold += 20
        lastMessage += ` 🧟 ${botId} captured your cell (${cell.x},${cell.y})! +20 gold`
      }
      
      // 2. Атака врагов с оружием
      if (lastMessage === "") {
        for (let i = 0; i < currentSize; i++) {
          for (let j = 0; j < currentSize; j++) {
            if (newGrid[i][j].isEnemy && newGrid[i][j].enemyHealth > 0) {
              const result = attackWithWeapon(i, j, newGrid, botId, newWeapon)
              newGrid = result.newGrid
              totalBotGold += result.goldEarned
              lastMessage += ` 🧟 ${botId} attacked enemy at (${i},${j})!${result.message}`
              break
            }
          }
          if (lastMessage !== "") break
        }
      }
      
      // 3. Стратегический захват пустых клеток
      if (lastMessage === "") {
        const strategicCell = getStrategicCell(newGrid, botId)
        if (strategicCell && newGrid[strategicCell.x][strategicCell.y].owner === '0x0000') {
          newGrid[strategicCell.x][strategicCell.y].owner = botId
          totalBotGold += 10
          lastMessage += ` 🧟 ${botId} captured (${strategicCell.x},${strategicCell.y})! +10 gold`
        }
      }
      
      updatedBotGold += totalBotGold
      
      return { newGrid, goldEarned: totalBotGold, newBotGold: updatedBotGold, newWeapon, message: lastMessage }
    }

  const captureCell = async (x: number, y: number) => {
    if (!account) {
      setMessage('Please connect wallet first')
      await connectWallet()
      return
    }
    
    if (stats.gameOver) {
      setMessage('Game over! Press Next Level')
      return
    }

    const cell = grid[x][y]
    if (!cell) return
    
    // Захват клетки бота
    if (cell.owner?.startsWith('BOT')) {
      if (isSurrounded(x, y, grid, account)) {
        setLoading(true)
        const newGrid = [...grid.map(row => [...row])]
        newGrid[x][y].owner = account
        const newGold = gold + 20
        
        setGold(newGold)
        setGrid(newGrid)
        setMessage(`✅ Captured zombie cell (${x},${y}) by surrounding! +20 gold`)
        
        if (checkGameOver(newGrid)) {
          const counts = getCounts(newGrid)
          const winner = counts.playerCells > counts.botCells ? 'Player' : (counts.botCells > counts.playerCells ? 'Zombies' : 'Tie')
          setStats({
            ...stats,
            gameOver: true,
            winner: winner,
            playerCells: counts.playerCells,
            botCells: counts.botCells,
            emptyCells: counts.emptyCells
          })
          setLoading(false)
          return
        }
        
        // Ходы всех ботов
        let currentGrid = newGrid
        let currentGold = newGold
        let currentBotGold = botGold
        let currentBotWeapons = { ...botWeapons }

        for (let b = 1; b <= activeBots; b++) {
          const botId = b === 1 ? 'BOT' : `BOT_${b}`
          const botCurrentWeapon = currentBotWeapons[botId] || null
          
          const result = botMove(currentGrid, botId, botCurrentWeapon, currentBotGold)
          currentGrid = result.newGrid
          currentBotGold = result.newBotGold
          currentBotWeapons[botId] = result.newWeapon
          setMessage(result.message)
          
          await new Promise(resolve => setTimeout(resolve, 200))
        }

        setBotWeapons(currentBotWeapons)
        setGold(currentGold)
        setBotGold(currentBotGold)
        setGrid(currentGrid)
        setTurn(prev => prev + 1)
        setLoading(false)
        return
      } else {
        setMessage(`❌ Cannot capture zombie cell (${x},${y})! Surround it first!`)
        return
      }
    }
    
    // Атака врага с оружием
    if (cell.isEnemy && cell.enemyHealth > 0) {
      setLoading(true)
      const result = attackWithWeapon(x, y, grid, account, equippedWeapon)
      
      const newGold = gold + result.goldEarned
      const newBotGold = botGold
      
      setGold(newGold)
      setBotGold(newBotGold)
      setGrid(result.newGrid)
      setMessage(result.message)
      
      if (checkGameOver(result.newGrid)) {
        const counts = getCounts(result.newGrid)
        const winner = counts.playerCells > counts.botCells ? 'Player' : (counts.botCells > counts.playerCells ? 'Zombies' : 'Tie')
        setStats({
          ...stats,
          gameOver: true,
          winner: winner,
          playerCells: counts.playerCells,
          botCells: counts.botCells,
          emptyCells: counts.emptyCells
        })
        setLoading(false)
        return
      }
      
      // Ходы всех ботов
      let currentGrid = result.newGrid
      let currentGold = newGold
      let currentBotGold = botGold
      let currentBotWeapons = { ...botWeapons }

      for (let b = 1; b <= activeBots; b++) {
        const botId = b === 1 ? 'BOT' : `BOT_${b}`
        const botCurrentWeapon = currentBotWeapons[botId] || null
        
        const botResult = botMove(currentGrid, botId, botCurrentWeapon, currentBotGold)
        currentGrid = botResult.newGrid
        currentBotGold = botResult.newBotGold
        currentBotWeapons[botId] = botResult.newWeapon
        setMessage(botResult.message)
        
        await new Promise(resolve => setTimeout(resolve, 200))
      }

      setBotWeapons(currentBotWeapons)
      setGold(currentGold)
      setBotGold(currentBotGold)
      setGrid(currentGrid)
      setTurn(prev => prev + 1)
      setLoading(false)
      return
    }
    
    // Обработка опасной зоны (скрытая)
    if (cell.isHazard && !cell.hazardRevealed) {
      setLoading(true)
      const newGrid = [...grid.map(row => [...row])]
      newGrid[x][y].hazardRevealed = true
      setGrid(newGrid)
      setMessage(`⚠️ Hidden hazard revealed at (${x},${y})! Surround it to capture!`)
      setLoading(false)
      return
    }
    
    // Обработка опасной зоны (раскрытая)
    if (cell.isHazard && cell.hazardRevealed) {
      if (!isSurrounded(x, y, grid, account)) {
        setMessage(`💀 Cannot capture hazard at (${x},${y})! Surround it first!`)
        return
      }
      
      setLoading(true)
      const newGrid = [...grid.map(row => [...row])]
      newGrid[x][y].owner = account
      const newGold = gold + 30
      
      setGold(newGold)
      setGrid(newGrid)
      setMessage(`🎁 Hazard neutralized at (${x},${y})! +30 gold!`)
      
      if (checkGameOver(newGrid)) {
        const counts = getCounts(newGrid)
        const winner = counts.playerCells > counts.botCells ? 'Player' : (counts.botCells > counts.playerCells ? 'Zombies' : 'Tie')
        setStats({
          ...stats,
          gameOver: true,
          winner: winner,
          playerCells: counts.playerCells,
          botCells: counts.botCells,
          emptyCells: counts.emptyCells
        })
        setLoading(false)
        return
      }
      
      let currentGrid = newGrid
      let currentGold = newGold
      let currentBotGold = botGold
      let currentBotWeapons = { ...botWeapons }

      for (let b = 1; b <= activeBots; b++) {
        const botId = b === 1 ? 'BOT' : `BOT_${b}`
        const botCurrentWeapon = currentBotWeapons[botId] || null
        
        const result = botMove(currentGrid, botId, botCurrentWeapon, currentBotGold)
        currentGrid = result.newGrid
        currentBotGold = result.newBotGold
        currentBotWeapons[botId] = result.newWeapon
        setMessage(result.message)
        
        await new Promise(resolve => setTimeout(resolve, 200))
      }

      setBotWeapons(currentBotWeapons)
      setGold(currentGold)
      setBotGold(currentBotGold)
      setGrid(currentGrid)
      setTurn(prev => prev + 1)
      setLoading(false)
      return
    }
    
    // Пустая клетка
    if (cell.owner === '0x0000' && !cell.isHazard && !cell.isEnemy) {
      setLoading(true)
      const newGrid = [...grid.map(row => [...row])]
      newGrid[x][y].owner = account
      const newGold = gold + 10
      
      setGold(newGold)
      setGrid(newGrid)
      setMessage(`✅ Captured (${x},${y})! +10 gold`)
      
      if (checkGameOver(newGrid)) {
        const counts = getCounts(newGrid)
        const winner = counts.playerCells > counts.botCells ? 'Player' : (counts.botCells > counts.playerCells ? 'Zombies' : 'Tie')
        setStats({
          ...stats,
          gameOver: true,
          winner: winner,
          playerCells: counts.playerCells,
          botCells: counts.botCells,
          emptyCells: counts.emptyCells
        })
        setLoading(false)
        return
      }
      
      let currentGrid = newGrid
      let currentGold = newGold
      let currentBotGold = botGold
      let currentBotWeapons = { ...botWeapons }

      for (let b = 1; b <= activeBots; b++) {
        const botId = b === 1 ? 'BOT' : `BOT_${b}`
        const botCurrentWeapon = currentBotWeapons[botId] || null
        
        const result = botMove(currentGrid, botId, botCurrentWeapon, currentBotGold)
        currentGrid = result.newGrid
        currentBotGold = result.newBotGold
        currentBotWeapons[botId] = result.newWeapon
        setMessage(result.message)
        
        await new Promise(resolve => setTimeout(resolve, 200))
      }

      setBotWeapons(currentBotWeapons)
      setGold(currentGold)
      setBotGold(currentBotGold)
      setGrid(currentGrid)
      setTurn(prev => prev + 1)
      setLoading(false)
      return
    }
  }

  const nextLevel = () => {
    setStats(prev => ({
      ...prev,
      level: prev.level + 1,
      gameOver: false,
      winner: null
    }))
    
  }
  
  useEffect(() => {
    if (stats.level > 1 || stats.gameOver === false) {
      initGame()
    }
  }, [stats.level])

  const getCellClass = (cell: Cell): string => {
    if (!cell) return 'cell empty-cell'
    if (cell.isEnemy && cell.enemyHealth > 0) return 'cell enemy-cell'
    if (cell.isHazard && cell.hazardRevealed) return 'cell hazard-cell'
    if (cell.isHazard && !cell.hazardRevealed && cell.owner === '0x0000') return 'cell hidden-cell'
    if (cell.owner === account) return 'cell player-cell'
    if (cell.owner?.startsWith('BOT')) return 'cell zombie-cell'
    if (cell.owner === '0x0000') return 'cell empty-cell'
    return 'cell empty-cell'
  }

  const getCellSymbol = (cell: Cell) => {
    if (!cell) return ''
    if (cell.isEnemy && cell.enemyHealth > 0) return `👹${cell.enemyHealth}`
    if (cell.isHazard && cell.hazardRevealed) return '☢️'
    if (cell.isHazard && !cell.hazardRevealed && cell.owner === '0x0000') return '❓'
    if (cell.owner === account) return '👑'
    if (cell.owner?.startsWith('BOT')) return '🧟'
    return ''
  }

  const formatAddress = (addr: string) => {
    if (!addr || addr === '0x0000') return 'Empty'
    if (addr === 'BOT') return 'Zombie'
    if (addr?.startsWith('BOT')) return 'Zombie'
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`
  }

  const currentCounts = grid.length > 0 ? getCounts(grid) : { playerCells: 0, botCells: 0, emptyCells: MAP_SIZE * MAP_SIZE }

  return (
    <div className="App">
      <header className="App-header">
        <h1>🏰 Territory Wars</h1>
        {!account ? (
          <button onClick={connectWallet} className="connect-btn">
            🔌 Connect Keplr
          </button>
        ) : (
          <div className="wallet-info">
            <span>👤 {formatAddress(account)}</span>
            <span>💰 {gold} gold</span>
            <span>🧟 {botGold} gold</span>
            <span>🌍 Level {stats.level}</span>
            <span>🗺️ Size: {grid.length}x{grid.length}</span>
            <span>🧟 Bots: {activeBots}</span>
            {Object.keys(botWeapons).length > 0 && (
              <span>🧟 Bot weapons: {Object.values(botWeapons).filter(w => w).map(w => w?.icon).join(', ')}</span>
            )}
            <button onClick={() => setShowShop(!showShop)} className="shop-btn" style={{background: '#ff9800', padding: '5px 15px', borderRadius: '5px', border: 'none', cursor: 'pointer'}}>
              🛒 Shop
            </button>
            {equippedWeapon && <span>⚔️ {equippedWeapon.icon} {equippedWeapon.name}</span>}
          </div>
        )}
      </header>
      
      <div className="game-container">
        <div className="game-map">
          <h2>Battle Map {loading && '⏳'}</h2>
          
          <div className="cell-counter">
            <span>🟢 Player: {currentCounts.playerCells}</span>
            <span>🧟 Zombies: {currentCounts.botCells}</span>
            <span>⚪ Empty: {currentCounts.emptyCells}</span>
          </div>
          
          {showShop && (
            <div className="shop-modal" style={{position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', background: '#1a1a2e', padding: '20px', borderRadius: '15px', zIndex: 1000, border: '2px solid #ffcc00', maxWidth: '600px'}}>
              <h3 style={{color: '#ffcc00'}}>🛒 Weapon Shop</h3>
              <div style={{display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px', marginTop: '15px'}}>
                {weapons.map(weapon => (
                  <div key={weapon.id} style={{background: '#0d0d1a', padding: '10px', borderRadius: '8px', border: '1px solid #ffcc00'}}>
                    <div style={{fontSize: '24px'}}>{weapon.icon}</div>
                    <div style={{fontWeight: 'bold'}}>{weapon.name}</div>
                    <div style={{fontSize: '12px', color: '#aaa'}}>{weapon.description}</div>
                    <div style={{color: '#ffcc00'}}>💰 {weapon.price}</div>
                    <button onClick={() => buyWeapon(weapon)} style={{marginTop: '8px', background: '#ff9800', border: 'none', padding: '5px 10px', borderRadius: '5px', cursor: 'pointer'}}>Buy</button>
                  </div>
                ))}
              </div>
              <button onClick={() => setShowShop(false)} style={{marginTop: '15px', background: '#ff4444', border: 'none', padding: '8px 20px', borderRadius: '5px', cursor: 'pointer'}}>Close</button>
            </div>
          )}
          
          {stats.gameOver && (
            <div className="game-over">
              <h3>🏆 GAME OVER 🏆</h3>
              <p>Winner: {stats.winner}</p>
              <p>Player cells: {stats.playerCells} | Zombies: {stats.botCells}</p>
              <button onClick={nextLevel} className="next-level-btn">
                Next Level ➡️
              </button>
            </div>
          )}
          
          <div className="grid">
            {grid.map((row, i) => (
              <div key={i} className="grid-row">
                {row.map((cell, j) => (
                  <button
                    key={`${i}-${j}`}
                    className={getCellClass(cell)}
                    onClick={() => captureCell(i, j)}
                    disabled={loading || !account || stats.gameOver}
                  >
                    <div className="cell-content">
                      <span className="cell-coord">{i},{j}</span>
                      <span className="cell-symbol">{getCellSymbol(cell)}</span>
                    </div>
                  </button>
                ))}
              </div>
            ))}
          </div>
          {message && <div className="message">{message}</div>}
        </div>
        
        <div className="game-sidebar">
          <div className="player-stats">
            <h3>📊 Game Rules</h3>
            <div className="stat">💰 Gold instead of points!</div>
            <div className="stat">🛒 Buy weapons in shop for better attacks</div>
            <div className="stat">🔪 Knife: 2 dmg | 🔫 Pistol: 4 dmg</div>
            <div className="stat">💥 Shotgun/Grenade: Area damage!</div>
            <div className="stat">☢️ Nuclear bomb: Destroys 5x5 area!</div>
            <div className="stat">🧟 Zombies have strategic AI</div>
            <div className="stat">🔄 Zombies block surrounding attempts</div>
            <div className="stat">🏁 Most cells wins when map is full</div>
            {!stats.gameOver && (
              <button onClick={forceEndRound} className="force-end-btn">
                ⚡ Force End Round
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default App