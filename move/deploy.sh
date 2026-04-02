#!/bin/bash
# deploy.sh

# Deploy Move contract
initia move deploy \
  --path ./contract \
  --network territory-1 \
  --sender 0x7E9B8359A078EB3C61ED96E37EFEF8C2294285C1

# Initialize game state
initia tx execute \
  --contract 0x7E9B8359A078EB3C61ED96E37EFEF8C2294285C1 \
  --function initialize \
  --args "admin" \
  --chain-id territory-1

# Build frontend
cd frontend
npm install
npm run build

# Deploy frontend to IPFS or web server
echo "Frontend built successfully. Deploy the build folder to your hosting service."