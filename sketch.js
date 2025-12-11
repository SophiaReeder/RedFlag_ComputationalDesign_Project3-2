// RED FLAG: Interactive Misinformation Visualization
// Graduate Design Project: Information quality in the era of generative AI

// --- GLOBAL VARIABLES ---
let platforms = [
  { name: "Twitter",   logoSVG: "X-LOGO.svg",         logo: null },
  { name: "Facebook",  logoSVG: "FACEBOOK-LOGO.svg",  logo: null },
  { name: "Instagram", logoSVG: "INSTAGRAM-LOGO.svg", logo: null },
  { name: "YouTube",   logoSVG: "YOUTUBE-LOGO.svg",   logo: null },
  { name: "TikTok",    logoSVG: "TIKTOK-LOGO.svg",    logo: null },
  { name: "Reddit",    logoSVG: "REDDIT-LOGO.svg",    logo: null },
  { name: "LinkedIn",  logoSVG: "LINKEDIN-LOGO.svg",  logo: null }
];

let table;
let posts = [];
let minShares = Infinity;
let maxShares = -Infinity;

let projectLogo; 

// --- VISUALIZATION STATE ---
// -0.50 : Hero Fully Visible
// -0.45 : Icons start rising immediately
//  0.00 : Icons fully centered
//  2.00 : Visualization Complete (Grouped)
//  2.30 : Footer Fully Visible
let zoom = -0.5; 

let activeFilter = null; 
let filterButtons = [];  

// --- Background Falling Posts System ---
let backgroundPosts = []; 
let spawnTimer = 0;       

function preload() {
  table = loadTable("social media content and misinformation data.csv", "csv", "header");
  projectLogo = loadImage("redflag.svg");
  for (let p of platforms) {
    p.logo = loadImage(p.logoSVG);
  }
}

function setup() {
  createCanvas(windowWidth, windowHeight, P2D);
  textFont("Inter"); 

  for (let r = 0; r < table.getRowCount(); r++) {
    let s = table.getNum(r, "Share_Count");
    if (!isNaN(s)) {
      minShares = min(minShares, s);
      maxShares = max(maxShares, s);
    }
  }
  if (minShares === Infinity) { minShares = 0; maxShares = 1; }

  initPosts();
}

function initPosts() {
  posts = [];
  let cx = width / 2;
  let cy = height / 2;
  let radius = min(width, height) * 0.20;

  // Square Root Sizing
  let sqrtMin = sqrt(minShares);
  let sqrtMax = sqrt(maxShares);

  for (let r = 0; r < table.getRowCount(); r++) {
    let shares = table.getNum(r, "Share_Count");
    
    let val = sqrt(shares);
    // Mapped size: 18px to 85px
    let baseSize = map(val, sqrtMin, sqrtMax, 18, 85);

    let dispersedPos;
    for (let tries = 0; tries < 200; tries++) { 
      let candidate = createVector(random(width), random(height));
      let ok = true;
      for (let o of posts) {
        let minDist = (baseSize/2 + o.size/2) * 1.1; 
        if (p5.Vector.dist(candidate, o.dispersedPos) < minDist) {
          ok = false; break;
        }
      }
      if (ok) { dispersedPos = candidate; break; }
    }
    if (!dispersedPos) dispersedPos = createVector(random(width), random(height));

    let angle = map(r, 0, table.getRowCount(), 0, TWO_PI);
    let circlePos = createVector(cx + cos(angle) * radius, cy + sin(angle) * radius);

    let platformName = table.getString(r, "Platform");
    let plat = platforms.find(p => p.name === platformName) || platforms[0];
    let flagRaw = table.getString(r, "Misinformation_Flag") || "";

    let contentText = table.getString(r, "Content_Text") || "";
    if (contentText.length > 100) contentText = contentText.substring(0, 100) + "...";

    posts.push({
      size: baseSize,
      shares,
      platform: plat,
      flagRaw,
      text: contentText,
      dispersedPos,
      circlePos,
      groupPos: null
    });
  }
  assignGroupPositions();
}

function assignGroupPositions() {
  let byPlatform = {};
  for (let p of posts) {
    let name = p.platform.name;
    if (!byPlatform[name]) byPlatform[name] = [];
    byPlatform[name].push(p);
  }

  let orderedNames = platforms.map(pl => pl.name).filter(name => byPlatform[name] && byPlatform[name].length > 0);
  let colCount = orderedNames.length;
  let marginX = width * 0.16;
  let availableWidth = width - marginX * 2;
  let colSpacing = colCount > 1 ? availableWidth / (colCount - 1) : 0;

  for (let i = 0; i < orderedNames.length; i++) {
    let arr = byPlatform[orderedNames[i]];
    shuffle(arr, true); 
    // Increased step Y slightly to accommodate bigger icons
    let stepY = min(130, max(60, height / (arr.length + 1)));
    
    let startY = height * 0.22; 
    let x = marginX + i * colSpacing;
    for (let j = 0; j < arr.length; j++) {
      arr[j].groupPos = createVector(x, startY + j * stepY);
    }
  }
}

// --- MAIN DRAW LOOP ---

function draw() {
  drawAuroraBackground(0);

  // --- CALCULATE TIMELINE ---
  let heroScrollY = 0;
  if (zoom < 0) {
    heroScrollY = map(zoom, -0.5, 0.0, 0, -height * 1.2);
  } else {
    heroScrollY = -height * 1.2; 
  }

  let iconSlideOffset = map(zoom, -0.45, 0.0, height * 1.1, 0, true);
  
  let footerOffset = 0;
  if (zoom > 2.0) {
    footerOffset = map(zoom, 2.0, 2.3, 0, -height);
  }

  let bgGlobalAlpha = map(zoom, -0.5, -0.25, 255, 0, true);

  // --- 2. RENDER HERO BACKGROUND ---
  if (heroScrollY > -height) {
    drawHeroBackground(heroScrollY);
  }

  // --- 3. RENDER RAINING TEXT ---
  if (bgGlobalAlpha > 5) {
    manageBackgroundPosts(bgGlobalAlpha, heroScrollY);
  } else {
    backgroundPosts = []; 
  }

  // --- 4. RENDER ICONS ---
  push();
  translate(0, footerOffset); 

  let phase = map(zoom, 0.0, 2.0, 0, 2.0, true); 
  phase = min(phase, 2.0); 

  // --- MODIFIED SIZE SCALING LOGIC ---
  let globalSizeScale = 0.45; // Default small size for Circle phase

  if (phase <= 1.0) {
    // Phase 0 -> 1: Shrink from Hero(1.15) to Circle(0.45)
    globalSizeScale = map(phase, 0, 1, 1.15, 0.45);
  } else if (phase <= 1.5) {
    // Phase 1 -> 1.5: Stay small during rotation
    globalSizeScale = 0.45; 
  } else {
    // Phase 1.5 -> 2.0: Grow bigger for Grouped columns (0.45 -> 0.75)
    globalSizeScale = map(phase, 1.5, 2.0, 0.45, 0.75);
  }
  // -----------------------------------
  
  if (phase >= 1.5) {
    drawFilterButtons();
  }
  let applyFilter = activeFilter !== null && phase >= 1.5;

  let hovered = null;
  let closest = Infinity;

  for (let p of posts) {
    let d = p.size * globalSizeScale;
    let x, y;

    if (phase <= 1.0) {
      x = lerp(p.dispersedPos.x, p.circlePos.x, phase);
      y = lerp(p.dispersedPos.y, p.circlePos.y, phase);
    } else if (phase <= 1.5) {
      let tRot = map(phase, 1.0, 1.5, 0, 1);
      let angleOffset = tRot * TWO_PI;
      let cx = width / 2; let cy = height / 2;
      let vx = p.circlePos.x - cx; let vy = p.circlePos.y - cy;
      x = cx + (vx * cos(angleOffset) - vy * sin(angleOffset));
      y = cy + (vx * sin(angleOffset) + vy * cos(angleOffset));
    } else {
      let tGroup = constrain(map(phase, 1.5, 2, 0, 1), 0, 1);
      x = lerp(p.circlePos.x, p.groupPos.x, tGroup);
      y = lerp(p.circlePos.y, p.groupPos.y, tGroup);
    }

    y += iconSlideOffset;

    let adjustedMouseY = mouseY - footerOffset;
    let distToMouse = dist(mouseX, adjustedMouseY, x, y);
    
    let isHover = (iconSlideOffset < 100) && (zoom < 2.05) && distToMouse < d / 2;

    if (isHover && distToMouse < closest) {
      closest = distToMouse;
      hovered = { x, y, p };
    }

    let dim = applyFilter && normalizeFlag(p.flagRaw) !== activeFilter;
    drawIcon(x, y, d, isHover, p, dim, 255);
  }

  if (hovered) drawTooltip(hovered);
  
  pop(); 

  // --- 5. RENDER HERO TEXT & LOGO ---
  if (heroScrollY > -height) {
    drawHeroContent(255, heroScrollY);
  }

  // --- 6. RENDER FOOTER ---
  if (zoom > 2.0) {
    drawFooter(height + footerOffset); 
  }
}

// --- GRADIENT BACKGROUND ---
function drawAuroraBackground(yOffset) {
  push();
  translate(0, yOffset);
  
  let ctx = drawingContext;
  let gradient = ctx.createLinearGradient(0, 0, width, height);
  
  gradient.addColorStop(0.0, "#080810"); 
  gradient.addColorStop(0.4, "#1a1025");
  gradient.addColorStop(0.8, "#0a1525");
  gradient.addColorStop(1.0, "#131313");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  pop();
}

function drawHeroBackground(scrollY) {
  drawAuroraBackground(scrollY);
}

// --- BACKGROUND TYPING POSTS ---
function manageBackgroundPosts(globalAlpha, scrollY) {
  if (millis() > spawnTimer) {
    let randomPost = random(posts);
    if (randomPost && randomPost.text) {
        backgroundPosts.push(new FallingPost(randomPost.text));
    }
    spawnTimer = millis() + random(200, 600);
  }

  for (let i = backgroundPosts.length - 1; i >= 0; i--) {
    let fp = backgroundPosts[i];
    fp.update();
    fp.display(globalAlpha, scrollY); 
    if (fp.isOffScreen(scrollY)) {
      backgroundPosts.splice(i, 1);
    }
  }
}

class FallingPost {
  constructor(fullText) {
    this.fullText = fullText;
    this.currentText = "";
    this.pos = createVector(random(0, width), random(-150, -20)); 
    this.size = random(12, 42); 
    this.speed = map(this.size, 12, 42, 0.8, 3.5); 
    this.baseAlpha = random(10, 40); 
    this.typeIndex = 0;
    this.lastTypeTime = 0;
    this.typeSpeed = random(30, 80); 
  }

  update() {
    this.pos.y += this.speed;
    if (millis() - this.lastTypeTime > this.typeSpeed && this.typeIndex < this.fullText.length) {
      this.currentText += this.fullText.charAt(this.typeIndex);
      this.typeIndex++;
      this.lastTypeTime = millis();
    }
  }

  display(globalAlpha, scrollY) {
    push();
    let effectiveAlpha = map(globalAlpha, 0, 255, 0, this.baseAlpha);
    fill(220, 220, 220, effectiveAlpha); 
    noStroke();
    textAlign(CENTER, TOP);
    textSize(this.size);
    textStyle(NORMAL);
    text(this.currentText, this.pos.x, this.pos.y + scrollY);
    pop();
  }

  isOffScreen(scrollY) {
    return (this.pos.y + scrollY) > height + 50 || (this.pos.y + scrollY) < -height;
  }
}

// --- UI COMPONENTS ---
function drawHeroContent(alpha, scrollY) {
  push();
  translate(0, scrollY);

  textAlign(CENTER, CENTER);
  rectMode(CENTER);
  imageMode(CENTER);

  let logoY = height * 0.14; 
  let logoWidth = min(width * 0.3, 100); 
  
  let logoHeight = 50; 
  if (projectLogo && projectLogo.width > 0) {
    logoHeight = logoWidth * (projectLogo.height / projectLogo.width);
  }

  tint(255, alpha); 
  if (projectLogo) {
    image(projectLogo, width/2, logoY, logoWidth, logoHeight);
  }
  noTint(); 

  let centerY = height * 0.58; 
  let fontSize = constrain(width * 0.035, 22, 46); 
  
  textSize(fontSize);
  textLeading(fontSize * 1.5); 
  textStyle(NORMAL); 
  
  let part1 = "In an era of Generative AI, the line between fact and fabrication is getting blurry.";
  let part2 = "As millions of unverified claims circulate daily, what shapes public opinion? Is it the content, or the circulation?";
  let fullText = part1 + "\n\n" + part2;
  
  noStroke();
  fill(255, alpha);
  text(fullText, width/2, centerY, width * 0.65, height * 0.8); 

  let bottomY = height - 50;
  let bounce = sin(millis() * 0.005) * 5;
  
  stroke(150, alpha);
  strokeWeight(1.5);
  noFill();
  beginShape();
  vertex(width/2 - 8, bottomY - 10 + bounce);
  vertex(width/2, bottomY + bounce);
  vertex(width/2 + 8, bottomY - 10 + bounce);
  endShape();

  pop();
}

function drawFooter(yPos) {
  push();
  translate(0, yPos);
  textAlign(CENTER, CENTER);
  rectMode(CENTER);
  imageMode(CENTER); 
  
  let centerY = height / 2;
  
  fill(150); 
  noStroke();
  textSize(14);
  textStyle(NORMAL); 
  text("Credits", width/2, centerY - 60); 
  
  fill(255);
  textSize(24); 
  textStyle(NORMAL);
  textLeading(36);
  text("Sophia Reeder & Thywill Olude", width/2, centerY - 10);
  
  fill(150); 
  textSize(14);
  textLeading(24);
  text("DESIGN 6430 - Grad Design Studio\nProf. Gaetan Robillard", width/2, centerY + 50);
  
  if (projectLogo) {
    let tinyW = 30;
    let tinyH = tinyW * (projectLogo.height / projectLogo.width);
    tint(255, 100);
    image(projectLogo, width/2, centerY + 120, tinyW, tinyH);
  }
  pop();
}

function drawFilterButtons() {
  textSize(14);
  textAlign(LEFT, CENTER);
  textStyle(NORMAL); 

  let labels = [
    { text: "flagged",   flag: "TRUE" },
    { text: "unflagged", flag: "FALSE" },
    { text: "uncertain", flag: "UNCERTAIN" }
  ];

  let paddingX = 18;
  let paddingY = 20;
  let gap = 20;
  let y = 40;

  let btnWidths = labels.map(l => textWidth(l.text) + paddingX * 2);
  let totalWidth = btnWidths.reduce((a, b) => a + b, 0) + gap * (labels.length - 1);
  let startX = width / 2 - totalWidth / 2;

  filterButtons = [];

  for (let i = 0; i < labels.length; i++) {
    let b = labels[i];
    let btnW = btnWidths[i];
    let btnH = paddingY * 2;
    let x = startX + btnWidths.slice(0, i).reduce((a, b) => a + b, 0) + i * gap;

    let isActive = activeFilter === b.flag;

    filterButtons.push({ flag: b.flag, x, y: y - btnH / 2, w: btnW, h: btnH });

    push();
    rectMode(CORNER);
    strokeWeight(1.5);

    if (isActive) {
      let c = getFlagBaseColor(b.flag);
      fill(c[0], c[1], c[2], 255 * 0.10);
      stroke(c[0], c[1], c[2], 255 * 0.60);
      rect(x, y - btnH / 2, btnW, btnH, 999);
      noStroke();
      fill(c[0], c[1], c[2]);
      text(b.text, x + paddingX, y);
    } else {
      noFill();
      stroke(255, 255, 255, 255 * 0.40);
      rect(x, y - btnH / 2, btnW, btnH, 999);
      noStroke();
      fill(255);
      text(b.text, x + paddingX, y);
    }
    pop();
  }
}

function drawIcon(x, y, d, hover, p, dim, iconAlpha = 255) {
  push();
  translate(x, y);
  imageMode(CENTER);
  
  let baseStroke = dim ? 15 : 80; 
  let finalStroke = map(iconAlpha, 0, 255, 0, baseStroke);

  noFill();
  stroke(255, finalStroke); 
  strokeWeight(1.5); 
  ellipse(0, 0, d, d); 

  let finalImgAlpha = iconAlpha;
  if (dim) finalImgAlpha = min(iconAlpha, 40);

  tint(255, finalImgAlpha); 
  
  if (hover) scale(1.05);
  
  image(p.platform.logo, 0, 0, d, d);
  noTint();
  pop();
}

function normalizeFlag(flagRaw) { return (flagRaw || "").trim().toUpperCase(); }

function getFlagBaseColor(flag) {
  let f = flag.toUpperCase();
  if (f === "TRUE") return [255, 36, 36];
  if (f === "FALSE") return [17, 174, 70];
  if (f === "UNCERTAIN") return [255, 144, 18];
  return [200, 200, 200];
}

function getCardColor(flagRaw) {
  let f = (flagRaw || "").toUpperCase();
  if (f === "TRUE") return color(178, 39, 46, 230);
  if (f === "FALSE") return color(49, 112, 58, 230);
  if (f === "UNCERTAIN") return color(196, 175, 17, 230);
  return color(40, 40, 40, 230);
}

function getFlagLabel(flagRaw) {
  let f = (flagRaw || "").toUpperCase();
  if (f === "TRUE") return "flagged";
  if (f === "FALSE") return "unflagged";
  if (f === "UNCERTAIN") return "uncertain";
  return "status unknown";
}

function drawTooltip(info) {
  let p = info.p;
  let w = 340;
  let h = 200;
  let x = info.x + 18;
  let y = info.y + 18;

  if (x + w > width) x -= w + 36;
  if (y + h > height) y -= h + 36;

  fill(getCardColor(p.flagRaw));
  noStroke();
  rect(x, y, w, h, 14);

  fill(255);
  textAlign(LEFT, TOP);
  textStyle(BOLD);
  textSize(14);
  text(getFlagLabel(p.flagRaw), x + 16, y + 14);

  textStyle(NORMAL);
  textSize(13);
  text(`${p.platform.name} · Shares: ${p.shares}`, x + 16, y + 36);

  textStyle(BOLD);
  textSize(20);
  let content = p.text || "";
  if (content.length > 220) content = content.substring(0, 220) + "…";
  text(content, x + 16, y + 68, w - 32);
}

function mouseWheel(e) {
  zoom += e.delta * 0.001;
  zoom = constrain(zoom, -0.5, 2.3);
  return false;
}

function mousePressed() {
  for (let b of filterButtons) {
    if (mouseX >= b.x && mouseX <= b.x + b.w &&
        mouseY >= b.y && mouseY <= b.y + b.h) {
      activeFilter = activeFilter === b.flag ? null : b.flag;
      return;
    }
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  initPosts();
}