import Phaser from 'phaser';
import { gameManager } from '../systems/GameManager';
import {
  TOWN_SAVE_KEY,
  addWanted,
  antiqueSale,
  coolWanted,
  fineFor,
  freshTown,
  hourLabel,
  jailSeconds,
  moveSpeed,
  nightAmount,
  type JobId,
  type MountKind,
  type TownSave,
} from '../systems/TownRules';
import { makeButton, makePanel } from '../ui/widgets';
import { COLORS, FONT, GAME_HEIGHT, GAME_WIDTH } from '../ui/theme';
import { POIS, SPAWN, WORLD_H, WORLD_W, blocked, placeName, slideMove, type Poi } from '../world/townMap';

interface Actor {
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
  label?: Phaser.GameObjects.Text;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  kind: 'folk' | 'named' | 'thug' | 'guard' | 'boss';
  homeX: number;
  homeY: number;
  cool: number;
  poiId?: string;
  downFor: number;
  street?: boolean;
  tall: number;
  phase: number;
  moving: boolean;
  stun: number;
}

const JOB_TEXT: Record<JobId, string> = {
  deliver: '把药包送到码头',
  thugs: '赶走南街混混',
  dock: '去码头问过河钱',
  reeds: '去芦苇荡看脚印',
  manor: '回旧宅看正厅',
  haul: '把码头货箱送到镇街',
};

export class TownScene extends Phaser.Scene {
  private state: TownSave = freshTown();
  private player!: Phaser.GameObjects.Image;
  private ride?: Phaser.GameObjects.Image;
  private actors: Actor[] = [];
  private stick = { x: 0, y: 0, active: false, ox: 130, oy: 1168 };
  private knob?: Phaser.GameObjects.Arc;
  private hudMoney?: Phaser.GameObjects.Text;
  private hudPlace?: Phaser.GameObjects.Text;
  private hudHint?: Phaser.GameObjects.Text;
  private night?: Phaser.GameObjects.Rectangle;
  private overlay?: Phaser.GameObjects.Container;
  private attackCool = 0;
  private hurtCool = 0;
  private near: Poi | null = null;
  private keys?: Record<string, Phaser.Input.Keyboard.Key>;
  private carrying = false;
  private moveTarget?: { x: number; y: number };
  private jailTick?: Phaser.Time.TimerEvent;
  private mountBtn?: Phaser.GameObjects.Container;
  private uiCam?: Phaser.Cameras.Scene2D.Camera;
  private saveCool = 0;
  private horseMark?: Phaser.GameObjects.Image;
  private cartMark?: Phaser.GameObjects.Image;
  private crate?: Phaser.GameObjects.Image;
  private hpFill?: Phaser.GameObjects.Rectangle;
  private miniMark?: Phaser.GameObjects.Arc;
  private pickCool = 0;
  private guardRush = false;
  private playerShadow?: Phaser.GameObjects.Ellipse;
  private gait = 0;
  private walking = false;
  private stepCool = 0;
  private face = 1;
  private anchor?: Phaser.GameObjects.Zone;
  private swingFor = 0;

  constructor() {
    super('town');
  }

  create(data?: { fresh?: boolean }): void {
    this.state = data?.fresh ? freshTown() : this.loadTown();
    this.actors = [];
    this.guardRush = false;
    this.pickCool = 0;
    this.overlay = undefined;
    this.carrying = this.state.carrying || this.state.activeJob === 'deliver' || this.state.activeJob === 'haul';
    this.cameras.main.setBounds(0, 0, WORLD_W, WORLD_H);
    this.cameras.main.setBackgroundColor('#1a2418');
    this.cameras.main.setZoom(1.22);
    this.add.image(WORLD_W / 2, WORLD_H / 2, 'map_liuxi').setDisplaySize(WORLD_W, WORLD_H);
    this.playerShadow = this.worldObject(this.add.ellipse(this.state.x, this.state.y + 2, 64, 22, 0x120c08, 0.48));
    this.player = this.add.image(this.state.x, this.state.y, 'sp_lu').setOrigin(0.5, 0.92);
    this.fitSprite(this.player, 142);
    this.rememberScale(this.player);
    this.ride = this.add.image(this.state.x, this.state.y, 'sp_horse').setOrigin(0.5, 0.92).setVisible(false);
    this.spawnWorld();
    this.anchor = this.add.zone(this.state.x, this.state.y, 8, 8);
    this.cameras.main.startFollow(this.anchor, true, 0.16, 0.16);
    this.uiCam = this.cameras.add(0, 0, GAME_WIDTH, GAME_HEIGHT);
    this.uiCam.setScroll(0, 0);
    this.uiCam.transparent = true;
    this.children.list.forEach((child) => this.uiCam?.ignore(child));
    this.night = this.hudObject(this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x101828, 0).setDepth(70));
    this.buildHud();
    this.keys = this.input.keyboard?.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,E,J,SPACE') as Record<string, Phaser.Input.Keyboard.Key>;
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => this.onDown(pointer));
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => this.onMove(pointer));
    this.input.on('pointerup', () => this.releaseStick());
    this.syncMountVisual();
    gameManager.audio.play('town');
    if (this.state.jailLeft > 0) {
      this.showJail();
    } else if (this.state.story === 0) {
      this.state.story = 1;
      this.toast('柳溪镇刚亮。拖动摇杆，或点地面行走。');
    }
    this.persist();
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(0.05, delta / 1000);
    this.attackCool = Math.max(0, this.attackCool - dt);
    this.hurtCool = Math.max(0, this.hurtCool - dt);
    this.swingFor = Math.max(0, this.swingFor - dt);
    this.saveCool -= dt;
    if (this.saveCool <= 0) {
      this.saveCool = 1.2;
      this.persist();
    }
    if (!this.overlay) this.stepPlayer(dt);
    this.stepActors(dt);
    this.coolChase(dt);
    this.state.hour = (this.state.hour + dt * 0.06) % 24;
    this.pickCool = Math.max(0, this.pickCool - dt);
    this.night?.setFillStyle(0x101828, nightAmount(this.state.hour));
    this.refreshHud();
    this.anchor?.setPosition(this.state.x, this.state.y);
    this.paintWalker(this.player, this.playerShadow, this.state.x, this.state.y, this.walking, this.gait, 142, this.face, this.swingFor > 0);
    this.ride?.setDepth(this.state.y);
    this.syncParked();
    this.crate?.setVisible(this.carrying).setPosition(this.state.x + 18, this.state.y - 8).setDepth(this.state.y + 3);
    this.actors.forEach((actor) => {
      const bob = actor.hp > 0 ? actor.phase : 0;
      this.paintWalker(actor.sprite, actor.shadow, actor.x, actor.y, actor.moving && actor.hp > 0, bob, actor.tall, actor.sprite.flipX ? -1 : 1, false);
      actor.shadow.setAlpha(actor.hp > 0 ? 0.34 : 0.12);
      actor.label?.setPosition(actor.x, actor.y - actor.tall - 8).setDepth(actor.y + 1);
      actor.label?.setAlpha(actor.hp > 0 ? 1 : 0.28);
    });
  }

  private paintWalker(
    sprite: Phaser.GameObjects.Image,
    shadow: Phaser.GameObjects.Ellipse | undefined,
    x: number,
    y: number,
    moving: boolean,
    phase: number,
    tall: number,
    face: number,
    swinging: boolean,
  ): void {
    const stride = moving ? Math.sin(phase) : Math.sin(phase * 0.35);
    const lift = moving ? Math.abs(Math.sin(phase)) * 11 : Math.abs(Math.sin(phase * 0.35)) * 2;
    const squash = moving ? 1 - Math.abs(Math.sin(phase)) * 0.06 : 1;
    const baseX = (sprite.getData('baseScaleX') as number | undefined) ?? sprite.scaleX;
    const baseY = (sprite.getData('baseScaleY') as number | undefined) ?? sprite.scaleY;
    const lunge = swinging ? face * 16 : 0;
    sprite.setPosition(x + lunge + stride * (moving ? 3 : 0), y - lift - (swinging ? 4 : 0));
    sprite.setAngle(swinging ? face * 18 : moving ? face * stride * 8 : 0);
    sprite.setScale(baseX * (swinging ? 1.06 : 1), baseY * squash);
    sprite.setDepth(y + 2);
    shadow?.setPosition(x, y + 3).setDepth(y).setScale(1.05 - lift * 0.02, 1);
    void tall;
  }

  private rememberScale(sprite: Phaser.GameObjects.Image): void {
    sprite.setData('baseScaleX', sprite.scaleX);
    sprite.setData('baseScaleY', sprite.scaleY);
  }

  private stepPlayer(dt: number): void {
    let dx = this.stick.x;
    let dy = this.stick.y;
    if (this.keys) {
      if (this.keys.A?.isDown || this.keys.LEFT?.isDown) dx -= 1;
      if (this.keys.D?.isDown || this.keys.RIGHT?.isDown) dx += 1;
      if (this.keys.W?.isDown || this.keys.UP?.isDown) dy -= 1;
      if (this.keys.S?.isDown || this.keys.DOWN?.isDown) dy += 1;
    }
    if (Math.hypot(dx, dy) < 0.08 && this.moveTarget) {
      const tx = this.moveTarget.x - this.state.x;
      const ty = this.moveTarget.y - this.state.y;
      const dist = Math.hypot(tx, ty);
      if (dist < 10) this.moveTarget = undefined;
      else {
        dx = tx / dist;
        dy = ty / dist;
      }
    } else if (Math.hypot(dx, dy) >= 0.08) {
      this.moveTarget = undefined;
    }
    const len = Math.hypot(dx, dy);
    if (len > 1) {
      dx /= len;
      dy /= len;
    }
    const speed = moveSpeed(this.state.mounted) * (this.carrying ? 0.78 : 1);
    const moved = slideMove(this.state.x, this.state.y, dx * speed * dt, dy * speed * dt);
    const traveled = Math.hypot(moved.x - this.state.x, moved.y - this.state.y);
    this.walking = traveled > 0.4;
    if (this.walking) {
      this.gait += dt * (this.state.mounted === 'none' ? 11 : 8);
      this.stepCool -= dt;
      if (this.stepCool <= 0) {
        this.stepCool = this.state.mounted === 'none' ? 0.28 : 0.2;
        gameManager.audio.step();
        this.puff(this.state.x, this.state.y + 2);
      }
    }
    this.state.x = moved.x;
    this.state.y = moved.y;
    this.ride?.setPosition(this.state.x, this.state.y + 8);
    if (dx < -0.1) {
      this.face = -1;
      this.player.setFlipX(true);
      this.ride?.setFlipX(true);
    }
    if (dx > 0.1) {
      this.face = 1;
      this.player.setFlipX(false);
      this.ride?.setFlipX(false);
    }
    this.near = this.closestPoi();
    if (this.keys?.E && Phaser.Input.Keyboard.JustDown(this.keys.E)) this.interact();
    if ((this.keys?.J && Phaser.Input.Keyboard.JustDown(this.keys.J)) || (this.keys?.SPACE && Phaser.Input.Keyboard.JustDown(this.keys.SPACE))) {
      this.strike();
    }
    this.tryFinishHaul();
  }

  private stepActors(dt: number): void {
    for (const actor of this.actors) {
      actor.cool = Math.max(0, actor.cool - dt);
      actor.stun = Math.max(0, actor.stun - dt);
      if (actor.hp <= 0) {
        actor.sprite.setAlpha(0.28);
        actor.label?.setAlpha(0.28);
        if (actor.street) {
          actor.downFor += dt;
          if (actor.downFor > 22) this.revive(actor);
        }
        continue;
      }
      actor.phase += dt * (actor.kind === 'named' ? 2.2 : 8);
      actor.moving = false;
      if (actor.stun > 0 || actor.kind === 'named') continue;
      const dist = Phaser.Math.Distance.Between(actor.x, actor.y, this.state.x, this.state.y);
      let tx = actor.homeX;
      let ty = actor.homeY;
      let speed = 42;
      if ((actor.kind === 'thug' || actor.kind === 'boss') && dist < 170) {
        tx = this.state.x;
        ty = this.state.y;
        speed = actor.kind === 'boss' ? 118 : 96;
      }
      if (actor.kind === 'guard' && this.state.wanted > 0) {
        tx = this.state.x;
        ty = this.state.y;
        speed = 128;
      }
      if (actor.kind === 'folk') {
        tx = actor.homeX + Math.sin(this.state.hour * 2.4 + actor.homeY) * 46;
        ty = actor.homeY + Math.cos(this.state.hour * 1.8 + actor.homeX) * 28;
        speed = 34;
      }
      const ang = Math.atan2(ty - actor.y, tx - actor.x);
      const step = slideMove(actor.x, actor.y, Math.cos(ang) * speed * dt, Math.sin(ang) * speed * dt);
      actor.moving = Math.hypot(step.x - actor.x, step.y - actor.y) > 0.3;
      actor.x = step.x;
      actor.y = step.y;
      actor.sprite.setFlipX(tx < actor.x);
      const hostile = actor.kind === 'thug' || actor.kind === 'boss' || (actor.kind === 'guard' && this.state.wanted > 0);
      if (hostile && dist < 48 && actor.cool <= 0) {
        actor.cool = 0.75;
        this.hurt(actor.kind === 'boss' ? 14 : 5);
      }
      if (actor.kind === 'guard' && this.state.wanted >= 2 && dist < 36 && this.hurtCool <= 0.2) this.arrest();
    }
  }

  private spawnWorld(): void {
    this.addActor('sp_folk', 'folk', 1200, 760, 24);
    this.addActor('sp_vendor', 'folk', 1380, 770, 24);
    this.addActor('sp_folk', 'folk', 1480, 800, 24);
    this.addActor('sp_folk', 'folk', 480, 800, 24);
    this.addActor('sp_folk', 'folk', 1100, 1100, 24);
    this.addActor('sp_folk', 'folk', 1680, 780, 24);
    this.addActor('sp_folk', 'folk', 2080, 1000, 24);
    this.addActor('sp_folk', 'folk', 1240, 900, 24);
    this.addActor('sp_folk', 'folk', 1560, 760, 24);
    this.addActor('sp_vendor', 'folk', 1360, 840, 24);
    this.addActor('sp_zhao', 'named', 1040, 730, 40, 'zhao');
    this.addActor('sp_popo', 'named', 1500, 790, 36, 'popo');
    this.addActor('sp_shen', 'named', 1280, 710, 36, 'shen');
    this.addActor('sp_thug', 'thug', 1500, 1100, 48, undefined, true);
    this.addActor('sp_thug', 'thug', 1680, 1120, 48, undefined, true);
    this.addActor('sp_guard', 'guard', 1720, 780, 56);
    this.addActor('sp_guard', 'guard', 1840, 760, 56);
    this.cartMark = this.worldObject(this.add.image(this.state.cartX, this.state.cartY, 'sp_rickshaw').setOrigin(0.5, 0.92).setDisplaySize(70, 120));
    this.horseMark = this.worldObject(this.add.image(this.state.horseX, this.state.horseY, 'sp_horse').setOrigin(0.5, 0.92).setDisplaySize(72, 108));
    this.crate = this.worldObject(this.add.image(this.state.x, this.state.y, 'sp_crate').setDisplaySize(36, 36).setVisible(false));
  }

  private addActor(key: string, kind: Actor['kind'], x: number, y: number, hp: number, poiId?: string, street = false): void {
    if (blocked(x, y)) {
      x += 24;
    }
    const tall = kind === 'boss' ? 156 : kind === 'folk' && key === 'sp_vendor' ? 124 : 136;
    const shadow = this.worldObject(this.add.ellipse(x, y + 2, 56, 18, 0x120c08, 0.46));
    const sprite = this.worldObject(this.add.image(x, y, key).setOrigin(0.5, 0.92));
    this.fitSprite(sprite, tall);
    this.rememberScale(sprite);
    let label: Phaser.GameObjects.Text | undefined;
    if (poiId) {
      const name = POIS.find((poi) => poi.id === poiId)?.label ?? '';
      label = this.worldObject(this.add.text(x, y - tall - 8, name, { fontFamily: FONT, fontSize: '20px', color: '#fff6df', stroke: '#1a120c', strokeThickness: 4 }).setOrigin(0.5));
    }
    this.actors.push({ sprite, shadow, label, x, y, hp, maxHp: hp, kind, homeX: x, homeY: y, cool: 0, poiId, downFor: 0, street, tall, phase: x * 0.01, moving: false, stun: 0 });
  }

  private revive(actor: Actor): void {
    actor.hp = actor.maxHp;
    actor.downFor = 0;
    actor.x = actor.homeX;
    actor.y = actor.homeY;
    actor.sprite.setAlpha(1).clearTint();
    actor.shadow.setAlpha(0.32);
  }

  private fitSprite(sprite: Phaser.GameObjects.Image, tall: number): void {
    const ratio = sprite.width / Math.max(1, sprite.height);
    sprite.setDisplaySize(Math.max(28, ratio * tall), tall);
  }

  private buildHud(): void {
    this.hudObject(this.add.rectangle(GAME_WIDTH / 2, 58, GAME_WIDTH, 116, 0x140f0c, 0.72).setDepth(80));
    this.hudPlace = this.hudObject(this.add.text(24, 14, '', { fontFamily: FONT, fontSize: '26px', color: COLORS.text }).setDepth(81));
    this.hudMoney = this.hudObject(this.add.text(24, 48, '', { fontFamily: FONT, fontSize: '20px', color: '#f0d7a2' }).setDepth(81));
    this.hudObject(this.add.rectangle(168, 92, 220, 12, 0x140e0a, 0.95).setDepth(81));
    this.hpFill = this.hudObject(this.add.rectangle(60, 92, 216, 8, 0xa33b32, 1).setOrigin(0, 0.5).setDepth(82));
    const miniW = 112;
    const miniH = Math.round((miniW * WORLD_H) / WORLD_W);
    this.hudObject(this.add.image(676, 168, 'map_liuxi').setDisplaySize(miniW, miniH).setDepth(81).setAlpha(0.92));
    this.hudObject(this.add.rectangle(676, 168, miniW + 6, miniH + 6, 0x000000, 0).setStrokeStyle(2, 0xc6a15b, 0.9).setDepth(82));
    this.miniMark = this.hudObject(this.add.circle(676, 168, 4, 0xc44536).setDepth(83));
    this.hudHint = this.hudObject(
      this.add
        .text(GAME_WIDTH / 2, 1248, '', { fontFamily: FONT, fontSize: '22px', color: '#f6edd8', align: 'center', wordWrap: { width: 700 } })
        .setOrigin(0.5)
        .setDepth(81),
    );
    this.hudObject(this.add.image(this.stick.ox, this.stick.oy, 'ui_stick').setDisplaySize(188, 188).setDepth(82));
    this.knob = this.hudObject(this.add.circle(this.stick.ox, this.stick.oy, 26, 0xc6a15b, 0.92).setDepth(83));
    this.hudButton(500, 1088, '用药', () => this.useMedicine());
    this.hudButton(640, 1088, '交谈', () => this.interact());
    this.mountBtn = this.hudButton(500, 1196, '坐骑', () => this.toggleNearestMount());
    this.hudButton(640, 1196, '出手', () => this.strike());
    this.hudButton(560, 96, '任务', () => this.openJobs(), 108, 52);
    this.hudButton(676, 96, '地图', () => this.openMap(), 108, 52);
  }

  private hudButton(x: number, y: number, label: string, onClick: () => void, w = 120, h = 72): Phaser.GameObjects.Container {
    const btn = makeButton(this, x, y, w, h, label, onClick, 0x4a3b2c, 24);
    btn.setDepth(90);
    this.hudObject(btn);
    btn.list.forEach((child) => {
      if ('setScrollFactor' in child) (child as Phaser.GameObjects.Image).setScrollFactor(0);
    });
    return btn;
  }

  private hudObject<T extends Phaser.GameObjects.GameObject>(obj: T): T {
    const pinned = obj as T & { setScrollFactor?: (value: number) => unknown };
    pinned.setScrollFactor?.(0);
    this.cameras.main.ignore(obj);
    return obj;
  }

  private worldObject<T extends Phaser.GameObjects.GameObject>(obj: T): T {
    this.uiCam?.ignore(obj);
    return obj;
  }

  private refreshHud(): void {
    const stars = '★'.repeat(this.state.wanted) + '☆'.repeat(5 - this.state.wanted);
    this.hudPlace?.setText(`${placeName(this.state.x, this.state.y)} · ${hourLabel(this.state.hour)}`);
    this.hudMoney?.setText(`${this.state.money} 文   气血 ${Math.max(0, this.state.hp)}   药 ${this.state.medicine}   ${stars}`);
    if (this.hpFill) this.hpFill.width = Math.max(2, 216 * Math.max(0, this.state.hp) / 120);
    const miniW = 112;
    const miniH = Math.round((miniW * WORLD_H) / WORLD_W);
    this.miniMark?.setPosition(676 - miniW / 2 + (this.state.x / WORLD_W) * miniW, 168 - miniH / 2 + (this.state.y / WORLD_H) * miniH);
    const ride = this.state.mounted === 'horse' ? ' · 骑马' : this.state.mounted === 'rickshaw' ? ' · 乘车' : '';
    const job = this.state.activeJob ? ` · ${JOB_TEXT[this.state.activeJob]}` : '';
    const carry = this.carrying ? ' · 身上有货' : '';
    const vehicleNear =
      Phaser.Math.Distance.Between(this.state.x, this.state.y, this.state.cartX, this.state.cartY) < 100
        ? '黄包车'
        : Phaser.Math.Distance.Between(this.state.x, this.state.y, this.state.horseX, this.state.horseY) < 100
          ? '驿马'
          : '';
    const folkNear = this.nearFolk();
    const prompt = this.near
      ? `靠近${this.near.label}，点交谈`
      : folkNear
        ? '靠近镇民，点交谈'
        : vehicleNear
          ? `靠近${vehicleNear}，点坐骑`
          : '拖动摇杆，或点地面行走';
    this.hudHint?.setText(prompt + ride + job + carry);
    const mountLabel = this.mountBtn?.list.find((child) => child instanceof Phaser.GameObjects.Text) as Phaser.GameObjects.Text | undefined;
    mountLabel?.setText(this.state.mounted === 'none' ? '坐骑' : '下来');
  }

  private closestPoi(): Poi | null {
    let best: Poi | null = null;
    let bestDist = 86;
    for (const poi of POIS) {
      if (poi.kind === 'vehicle') continue;
      const dist = Phaser.Math.Distance.Between(poi.x, poi.y, this.state.x, this.state.y);
      if (dist < bestDist) {
        best = poi;
        bestDist = dist;
      }
    }
    for (const actor of this.actors) {
      if (!actor.poiId) continue;
      const dist = Phaser.Math.Distance.Between(actor.x, actor.y, this.state.x, this.state.y);
      if (dist < bestDist) {
        best = POIS.find((poi) => poi.id === actor.poiId) ?? best;
        bestDist = dist;
      }
    }
    return best;
  }

  private interact(): void {
    if (this.overlay) return;
    if (this.state.mounted !== 'none' && !this.near) {
      this.dismount();
      return;
    }
    const poi = this.near;
    if (!poi) {
      if (this.nearFolk()) {
        this.talkFolk();
        return;
      }
      this.toast('附近没有可交谈的人或物件');
      return;
    }
    if (poi.id === 'zhao') this.talkZhao();
    else if (poi.id === 'popo') this.openTalk('沈婆婆', '药铺里还有金疮药。手头紧的话，告示墙上有活，码头也能搬货。');
    else if (poi.id === 'shen') this.talkClinic();
    else if (poi.id === 'tea') this.talkTea();
    else if (poi.id === 'notice') this.openJobs();
    else if (poi.id === 'stall') this.talkStall();
    else if (poi.id === 'dock') this.talkDock();
    else if (poi.id === 'manor') this.talkManor();
    else if (poi.id === 'reeds') this.talkReeds();
    else if (poi.id === 'yamen') this.talkYamen();
    else if (poi.id === 'bun') this.talkBun();
    else if (poi.id === 'antique') this.talkAntique();
    else if (poi.id === 'inn') this.talkInn();
    else if (poi.id === 'fish') this.startFishing();
  }

  private nearFolk(): Actor | undefined {
    return this.actors.find(
      (actor) => actor.kind === 'folk' && actor.hp > 0 && Phaser.Math.Distance.Between(actor.x, actor.y, this.state.x, this.state.y) < 78,
    );
  }

  private talkFolk(): void {
    this.openTalk('镇民', '街上人来人往。问个路可以，伸手去掏荷包可就要惹差役。', [
      ['问路', () => this.openTalk('镇民', '往东过桥是码头，往西是陆家旧宅，南边芦苇荡夜里不太平。')],
      ['伸手', () => this.pickpocket()],
    ]);
  }

  private pickpocket(): void {
    this.closeOverlay();
    if (this.pickCool > 0) {
      this.toast('对方刚警觉过，先走开');
      return;
    }
    this.pickCool = 5;
    if (Math.random() < 0.55) {
      this.state.money += 8;
      this.toast('摸到 8 文');
    } else {
      this.state.wanted = addWanted(this.state.wanted, 1);
      this.state.unseen = 0;
      this.toast('被抓住手腕，差役看过来了');
    }
    this.persist();
  }

  private talkBun(): void {
    this.openTalk('包子摊', '热包子 4 文一个，垫一垫气血。', [['买包子', () => this.buyBun()]]);
  }

  private buyBun(): void {
    this.closeOverlay();
    if (this.state.money < 4) {
      this.toast('铜钱不够');
      return;
    }
    this.state.money -= 4;
    this.state.hp = Math.min(120, this.state.hp + 16);
    this.toast('吃了包子，气血回了一点');
    this.persist();
  }

  private talkInn(): void {
    this.openTalk('客栈掌柜', '住一晚 8 文，气血补满，时辰也会往前走。', [['住店', () => this.restInn()]]);
  }

  private restInn(): void {
    this.closeOverlay();
    if (this.state.money < 8) {
      this.toast('铜钱不够');
      return;
    }
    this.state.money -= 8;
    this.state.hp = 120;
    this.state.hour = (this.state.hour + 6) % 24;
    this.toast('在客栈歇过，精神回来了');
    this.persist();
  }

  private talkAntique(): void {
    this.openTalk('古玩摊', '十文一块毛石。切开看水色，好的能卖出价钱。', [['买毛石', () => this.buyStone()]]);
  }

  private buyStone(): void {
    this.closeOverlay();
    if (this.state.money < 10) {
      this.toast('铜钱不够');
      return;
    }
    this.state.money -= 10;
    this.polishStone(0, 3);
  }

  private polishStone(quality: number, left: number): void {
    this.openTalk('古玩摊', `再磨 ${left} 下。这一手下去，水色也许就出来了。`, [
      [
        '打磨',
        () => {
          const next = quality + (Math.random() < 0.45 ? 2 : Math.random() < 0.7 ? 1 : 0);
          if (left <= 1) {
            const pay = antiqueSale(next);
            this.closeOverlay();
            this.state.money += pay;
            this.toast(pay >= 10 ? `卖了 ${pay} 文，这手不亏` : `只卖了 ${pay} 文，亏了`);
            this.persist();
          } else this.polishStone(next, left - 1);
        },
      ],
    ]);
  }

  private startFishing(): void {
    if (this.overlay) return;
    let hits = 0;
    const layer = this.hudObject(this.add.container(0, 0).setDepth(120));
    const dim = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.5);
    const panel = makePanel(this, GAME_WIDTH / 2, 760, 640, 420);
    const title = this.add.text(GAME_WIDTH / 2, 600, '码头垂钓', { fontFamily: FONT, fontSize: '32px', color: COLORS.textDark }).setOrigin(0.5);
    const info = this.add.text(GAME_WIDTH / 2, 660, '浮子稳了再收竿。三条就收。', { fontFamily: FONT, fontSize: '24px', color: COLORS.textDark }).setOrigin(0.5);
    const track = this.add.rectangle(GAME_WIDTH / 2, 760, 380, 22, 0x2a2118, 0.25).setStrokeStyle(2, 0x5c4a38, 0.7);
    const zone = this.add.rectangle(GAME_WIDTH / 2, 760, 76, 36, 0x3f5c4a, 0.45).setStrokeStyle(2, 0x3f5c4a, 0.9);
    const marker = this.add.rectangle(GAME_WIDTH / 2 - 180, 760, 18, 66, 0x3d5c6b);
    layer.add([dim, panel, title, info, track, zone, marker]);
    this.overlay = layer;
    const swing = this.tweens.add({ targets: marker, x: GAME_WIDTH / 2 + 180, duration: 640, yoyo: true, repeat: -1 });
    const pull = makeButton(this, GAME_WIDTH / 2 - 115, 868, 200, 68, '收竿', () => {
      if (Math.abs(marker.x - GAME_WIDTH / 2) >= 40) {
        this.toast('鱼还没咬稳');
        return;
      }
      hits += 1;
      info.setText(`钓上 ${hits} 条`);
      if (hits >= 3) {
        swing.stop();
        this.closeOverlay();
        this.state.money += 9;
        this.toast('鱼卖掉了，得 9 文');
        this.persist();
      }
    });
    const leave = makeButton(
      this,
      GAME_WIDTH / 2 + 115,
      868,
      200,
      68,
      '收线',
      () => {
        swing.stop();
        this.closeOverlay();
      },
      COLORS.moss,
    );
    pull.setScrollFactor(0);
    leave.setScrollFactor(0);
    layer.add([pull, leave]);
  }

  private talkZhao(): void {
    this.openTalk('赵铁山', '码头上有人强收过河钱。你去看看。要是手头紧，也可以帮我拉一会儿风箱。', [
      ['问码头', () => this.acceptJob('dock')],
      ['拉风箱', () => this.startBellows()],
    ]);
  }

  private talkClinic(): void {
    this.openTalk('沈清寒', '药包在柜上。你可以买金疮药，也可以帮我把药包送到码头。', [
      ['买药 12文', () => this.buyMedicine()],
      ['送药', () => this.acceptJob('deliver')],
      ['理药', () => this.startHerbSort()],
    ]);
  }

  private talkTea(): void {
    this.openTalk('茶棚伙计', '一碗热茶 6 文，坐下歇口气，气血能缓过来。', [['喝茶', () => this.drinkTea()]]);
  }

  private talkStall(): void {
    if (this.state.activeJob === 'haul' && this.carrying) {
      this.finishHaul();
      return;
    }
    this.openTalk('货摊掌柜', '码头的货箱送到这里，一趟 10 文。');
  }

  private talkDock(): void {
    if (this.state.activeJob === 'deliver' && this.carrying) {
      this.carrying = false;
      this.finishJob('deliver', 22);
      this.openTalk('码头脚夫', '药包送到了。收过河钱的人往芦苇荡去了。');
      return;
    }
    if (this.state.activeJob === 'dock' && !this.state.jobsDone.includes('dock')) {
      this.finishJob('dock', 16);
      this.state.story = Math.max(this.state.story, 2);
      this.openTalk('码头脚夫', '账是夜里来的人收走的。他们不像镇上的混混，倒像有组织的。');
      return;
    }
    this.openTalk('码头脚夫', '船还在。要不要搬一箱货去镇街？一趟 10 文。', [['搬货', () => this.startHaul()]]);
  }

  private talkManor(): void {
    if (this.state.story < 2) {
      this.openTalk('门房', '少爷还没回来。镇上这几日不太平，你先在街面上走走。');
      return;
    }
    if (!this.state.jobsDone.includes('manor')) {
      this.state.activeJob = 'manor';
      this.spawnAmbush(360, 820, false);
      this.openTalk('陆云舟', '正厅里有人翻过东西。先把门口这两个蒙面人拦住。');
      return;
    }
    if (this.state.jobsDone.includes('reeds') && this.state.story < 4) {
      this.spawnAmbush(380, 840, true);
      this.state.story = 4;
      this.openTalk('玄影使', '残页不在你手里，也别想走出这道门。');
      return;
    }
    if (this.state.story >= 5) {
      this.openTalk('陆云舟', '旧宅暂时静了。你可以继续在柳溪镇走动，也可以回菜单看序章旧章。', [
        ['继续逛', () => this.closeOverlay()],
        ['回菜单', () => this.scene.start('menu')],
      ]);
      return;
    }
    this.openTalk('陆云舟', '门口清静了。芦苇荡那边若还有脚印，该去看一眼。');
  }

  private talkReeds(): void {
    if (this.state.story < 2) {
      this.openTalk('旁白', '芦苇还密。先把码头的事问清楚，再来这里不迟。');
      return;
    }
    if (!this.state.jobsDone.includes('reeds')) {
      this.spawnAmbush(1100, 1180, false);
      this.state.activeJob = 'reeds';
      this.openTalk('旁白', '泥地上有两行脚印，芦苇深处还有人。');
      return;
    }
    this.openTalk('旁白', '脚印到水边就断了。旧宅那边该回去看一眼。');
  }

  private talkYamen(): void {
    if (this.state.wanted <= 0) {
      this.openTalk('差役', '县衙今日无事。你若安分，这里不会留你。');
      return;
    }
    const fine = fineFor(this.state.wanted);
    this.openTalk('差役', `你身上有案子。罚金 ${fine} 文，或者进去把刑期坐完。`, [
      ['交罚金', () => this.payFine()],
      ['去坐牢', () => this.arrest()],
    ]);
  }

  private openJobs(): void {
    this.openTalk('告示墙', '今日有活：送药、赶混混、问过河钱、搬货。街上还能喝茶、吃包子、住店、赌石和钓鱼。', [
      ['送药', () => this.acceptJob('deliver')],
      ['赶混混', () => this.acceptJob('thugs')],
      ['搬货', () => this.startHaul()],
    ]);
  }

  private acceptJob(job: JobId): void {
    this.closeOverlay();
    if (job !== 'haul' && this.state.jobsDone.includes(job)) {
      this.toast('这件活已经做完了');
      return;
    }
    this.state.activeJob = job;
    if (job === 'deliver') this.carrying = true;
    if (job === 'thugs') this.toast('去镇街把两名混混打倒');
    if (job === 'dock') this.toast('去码头问问过河钱');
    this.persist();
  }

  private startHaul(): void {
    this.closeOverlay();
    this.state.activeJob = 'haul';
    this.carrying = true;
    this.toast('货箱在肩上，送到镇街货摊');
    this.persist();
  }

  private tryFinishHaul(): void {
    if (this.state.activeJob === 'haul' && this.carrying && Phaser.Math.Distance.Between(this.state.x, this.state.y, 1320, 790) < 70) {
      this.finishHaul();
    }
  }

  private finishHaul(): void {
    if (!this.carrying || this.state.activeJob !== 'haul') return;
    this.carrying = false;
    this.state.hauls += 1;
    this.state.money += 10;
    this.state.activeJob = null;
    this.toast('货送到了，得 10 文');
    this.persist();
  }

  private finishJob(job: JobId, pay: number): void {
    if (!this.state.jobsDone.includes(job)) this.state.jobsDone.push(job);
    this.state.money += pay;
    if (this.state.activeJob === job) this.state.activeJob = null;
    this.toast(`办成了，得 ${pay} 文`);
    this.persist();
  }

  private buyMedicine(): void {
    this.closeOverlay();
    if (this.state.money < 12) {
      this.toast('铜钱不够');
      return;
    }
    this.state.money -= 12;
    this.state.medicine += 1;
    this.toast('买下一包金疮药');
    this.persist();
  }

  private drinkTea(): void {
    this.closeOverlay();
    if (this.state.money < 6) {
      this.toast('铜钱不够');
      return;
    }
    this.state.money -= 6;
    this.state.hp = Math.min(120, this.state.hp + 28);
    this.toast('喝了热茶，气血缓过来了');
    this.persist();
  }

  private useMedicine(): void {
    if (this.overlay) return;
    if (this.state.medicine <= 0) {
      this.toast('没有金疮药了');
      return;
    }
    this.state.medicine -= 1;
    this.state.hp = Math.min(120, this.state.hp + 36);
    this.toast('敷上药，血止住了');
    this.persist();
  }

  private startHerbSort(): void {
    this.closeOverlay();
    let left = 6;
    this.openTalk('青禾医馆', `把柜上的草药理齐。还要点 ${left} 下。`, [
      [
        '理药',
        () => {
          left -= 1;
          if (left <= 0) {
            this.closeOverlay();
            this.state.money += 12;
            this.toast('药整理好了，得 12 文');
            this.persist();
          } else this.startHerbSortCount(left);
        },
      ],
    ]);
  }

  private startHerbSortCount(left: number): void {
    this.openTalk('青禾医馆', `还要点 ${left} 下。`, [
      [
        '理药',
        () => {
          const next = left - 1;
          if (next <= 0) {
            this.closeOverlay();
            this.state.money += 12;
            this.toast('药整理好了，得 12 文');
            this.persist();
          } else this.startHerbSortCount(next);
        },
      ],
    ]);
  }

  private startBellows(): void {
    this.closeOverlay();
    let hits = 0;
    const layer = this.hudObject(this.add.container(0, 0).setDepth(120));
    const dim = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.5);
    const panel = makePanel(this, GAME_WIDTH / 2, 760, 640, 420);
    const title = this.add.text(GAME_WIDTH / 2, 600, '拉风箱', { fontFamily: FONT, fontSize: '32px', color: COLORS.textDark }).setOrigin(0.5);
    const info = this.add.text(GAME_WIDTH / 2, 660, '火候到了就点鼓风。三次就成。', { fontFamily: FONT, fontSize: '24px', color: COLORS.textDark }).setOrigin(0.5);
    const track = this.add.rectangle(GAME_WIDTH / 2, 760, 380, 22, 0x2a2118, 0.25).setStrokeStyle(2, 0x5c4a38, 0.7);
    const zone = this.add.rectangle(GAME_WIDTH / 2, 760, 76, 36, 0xc6a15b, 0.45).setStrokeStyle(2, 0xa33b32, 0.9);
    const marker = this.add.rectangle(GAME_WIDTH / 2 - 180, 760, 18, 66, 0xa33b32);
    layer.add([dim, panel, title, info, track, zone, marker]);
    this.overlay = layer;
    const swing = this.tweens.add({ targets: marker, x: GAME_WIDTH / 2 + 180, duration: 700, yoyo: true, repeat: -1 });
    const blow = makeButton(this, GAME_WIDTH / 2 - 115, 868, 200, 68, '鼓风', () => {
      const centered = Math.abs(marker.x - GAME_WIDTH / 2) < 40;
      if (!centered) {
        this.toast('火候还没到');
        return;
      }
      hits += 1;
      info.setText(`成了 ${hits} 次`);
      if (hits >= 3) {
        swing.stop();
        this.closeOverlay();
        this.state.money += 14;
        this.toast('风箱拉完，得 14 文');
        this.persist();
      }
    });
    const leave = makeButton(
      this,
      GAME_WIDTH / 2 + 115,
      868,
      200,
      68,
      '歇手',
      () => {
        swing.stop();
        this.closeOverlay();
      },
      COLORS.moss,
    );
    blow.setScrollFactor(0);
    leave.setScrollFactor(0);
    layer.add([blow, leave]);
  }

  private toggleNearestMount(): void {
    if (this.overlay) return;
    if (this.state.mounted !== 'none') {
      this.dismount();
      return;
    }
    const horse = Phaser.Math.Distance.Between(this.state.x, this.state.y, this.state.horseX, this.state.horseY);
    const cart = Phaser.Math.Distance.Between(this.state.x, this.state.y, this.state.cartX, this.state.cartY);
    if (horse < 100) this.toggleMount('horse');
    else if (cart < 100) this.toggleMount('rickshaw');
    else this.toast('走近驿马或黄包车才能上去');
  }

  private toggleMount(kind: MountKind): void {
    if (this.state.mounted === kind) this.dismount();
    else {
      this.state.mounted = kind;
      this.toast(kind === 'horse' ? '上马，跑得更快' : '拉上黄包车');
      this.syncMountVisual();
      this.persist();
    }
  }

  private dismount(): void {
    if (!blocked(this.state.x, this.state.y)) {
      if (this.state.mounted === 'horse') {
        this.state.horseX = this.state.x;
        this.state.horseY = this.state.y;
      }
      if (this.state.mounted === 'rickshaw') {
        this.state.cartX = this.state.x;
        this.state.cartY = this.state.y;
      }
    }
    this.state.mounted = 'none';
    this.toast('下来了');
    this.syncMountVisual();
    this.persist();
  }

  private syncMountVisual(): void {
    if (!this.ride) return;
    if (this.state.mounted === 'none') {
      this.ride.setVisible(false);
      this.player.setAlpha(1);
      this.syncParked();
      return;
    }
    this.ride.setTexture(this.state.mounted === 'horse' ? 'sp_horse' : 'sp_rickshaw');
    if (this.state.mounted === 'horse') this.ride.setDisplaySize(78, 112);
    else this.ride.setDisplaySize(74, 118);
    this.ride.setVisible(true);
    this.player.setAlpha(0.92);
    this.syncParked();
  }

  private syncParked(): void {
    this.horseMark?.setPosition(this.state.horseX, this.state.horseY).setDepth(this.state.horseY).setVisible(this.state.mounted !== 'horse');
    this.cartMark?.setPosition(this.state.cartX, this.state.cartY).setDepth(this.state.cartY).setVisible(this.state.mounted !== 'rickshaw');
  }

  private coolChase(dt: number): void {
    if (this.overlay || this.state.wanted <= 0) return;
    const seen = this.actors.some(
      (actor) => actor.kind === 'guard' && actor.hp > 0 && Phaser.Math.Distance.Between(actor.x, actor.y, this.state.x, this.state.y) < 240,
    );
    const cooled = coolWanted(this.state.wanted, this.state.unseen, dt, seen);
    if (cooled.wanted < this.state.wanted) this.toast('差役暂时跟丢了');
    this.state.wanted = cooled.wanted;
    this.state.unseen = cooled.unseen;
    if (this.state.wanted >= 3 && !this.guardRush) {
      this.guardRush = true;
      this.addActor('sp_guard', 'guard', 1760, 800, 56);
      this.toast('县衙又派出差役');
    }
    if (this.state.wanted < 3) this.guardRush = false;
  }

  private strike(): void {
    if (this.overlay || this.attackCool > 0) return;
    this.attackCool = 0.34;
    this.swingFor = 0.2;
    this.gait += 1.4;
    this.slash();
    gameManager.audio.swing();
    const target = this.actors
      .filter((actor) => actor.hp > 0 && Phaser.Math.Distance.Between(actor.x, actor.y, this.state.x, this.state.y) < 86)
      .sort((a, b) => Phaser.Math.Distance.Between(a.x, a.y, this.state.x, this.state.y) - Phaser.Math.Distance.Between(b.x, b.y, this.state.x, this.state.y))[0];
    if (!target) {
      this.toast('这一下打空了');
      return;
    }
    const damage = target.kind === 'boss' ? 14 : 18;
    target.hp -= damage;
    const push = slideMove(target.x, target.y, this.face * 28, -10);
    target.x = push.x;
    target.y = push.y;
    target.stun = 0.4;
    target.sprite.setTint(0xfff2c8);
    this.burst(target.x, target.y - 48);
    this.cameras.main.shake(110, 0.008);
    gameManager.audio.hit();
    this.floatText(target.x, target.y - 78, `-${damage}`);
    this.time.delayedCall(220, () => target.sprite.clearTint());
    if (target.kind === 'folk' || target.kind === 'named') {
      this.state.wanted = addWanted(this.state.wanted, 1);
      this.state.unseen = 0;
      this.toast('打了镇上的人，差役盯上你了');
    }
    if (target.hp <= 0) this.onDowned(target);
    this.persist();
  }

  private onDowned(target: Actor): void {
    const thugsLeft = () => this.actors.filter((actor) => actor.kind === 'thug' && actor.hp > 0).length;
    if (target.kind === 'thug') {
      this.state.money += 4;
      if (this.state.activeJob === 'thugs' && thugsLeft() === 0) this.finishJob('thugs', 20);
      if (this.state.activeJob === 'manor' && this.actors.filter((actor) => actor.kind === 'thug' && actor.hp > 0 && actor.homeX < 700).length === 0) {
        this.finishJob('manor', 18);
      }
      if (this.state.activeJob === 'reeds' && this.actors.filter((actor) => actor.kind === 'thug' && actor.hp > 0 && actor.homeY > 1100).length === 0) {
        this.finishJob('reeds', 18);
        this.state.story = Math.max(this.state.story, 3);
      }
    }
    if (target.kind === 'boss') {
      this.state.story = 5;
      this.state.money += 40;
      this.openTalk('旁白', '玄影使退进雨雾里。柳溪镇的街巷还在，你可以继续走动。');
    }
    if (target.kind === 'guard') {
      this.state.wanted = addWanted(this.state.wanted, 2);
      this.state.unseen = 0;
      this.toast('打倒差役，通缉又重了');
    }
  }

  private spawnAmbush(x: number, y: number, boss: boolean): void {
    this.addActor('sp_thug', 'thug', x, y, 42);
    this.addActor('sp_thug', 'thug', x + 46, y + 28, 42);
    if (boss) this.addActor('sp_guard', 'boss', x + 18, y - 24, 130);
  }

  private hurt(amount: number): void {
    if (this.hurtCool > 0 || this.overlay) return;
    this.hurtCool = 0.65;
    this.state.hp -= amount;
    this.player.setTint(0xffb0a0);
    this.time.delayedCall(140, () => this.player.clearTint());
    this.cameras.main.shake(90, 0.005);
    gameManager.audio.hurt();
    this.floatText(this.state.x, this.state.y - 80, `-${amount}`);
    if (this.state.hp <= 0) {
      if (this.state.wanted > 0) {
        this.state.hp = 70;
        this.arrest();
        return;
      }
      this.state.hp = 80;
      this.state.money = Math.max(0, this.state.money - 10);
      this.state.x = SPAWN.x;
      this.state.y = SPAWN.y;
      this.state.mounted = 'none';
      this.syncMountVisual();
      this.toast('你昏过去，又在镇街醒来，丢了 10 文');
    }
    this.persist();
  }

  private arrest(): void {
    if (this.overlay && this.jailTick) return;
    this.closeOverlay();
    this.state.jailLeft = jailSeconds(Math.max(1, this.state.wanted));
    this.state.mounted = 'none';
    this.syncMountVisual();
    this.showJail();
  }

  private showJail(): void {
    this.closeOverlay();
    const layer = this.hudObject(this.add.container(0, 0).setDepth(120));
    const bg = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'bg_jail').setDisplaySize(GAME_WIDTH * 1.55, GAME_HEIGHT);
    const shade = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.28);
    const title = this.add.text(GAME_WIDTH / 2, 120, '县衙监房', { fontFamily: FONT, fontSize: '40px', color: '#f6edd8' }).setOrigin(0.5);
    const info = this.add
      .text(GAME_WIDTH / 2, 190, '', { fontFamily: FONT, fontSize: '24px', color: '#f0d7a2', align: 'center', wordWrap: { width: 640 } })
      .setOrigin(0.5);
    layer.add([bg, shade, title, info]);
    this.overlay = layer;
    const paint = () => info.setText(`剩余刑期 ${Math.max(0, this.state.jailLeft)} 息`);
    paint();
    this.jailTick = this.time.addEvent({
      delay: 1000,
      loop: true,
      callback: () => {
        this.state.jailLeft -= 1;
        paint();
        if (this.state.jailLeft <= 0) this.releaseJail();
      },
    });
    const sweep = makeButton(this, GAME_WIDTH / 2, 1080, 280, 74, '扫地减刑', () => {
      this.state.jailLeft = Math.max(0, this.state.jailLeft - 4);
      paint();
      this.toast('扫了一处院子');
      if (this.state.jailLeft <= 0) this.releaseJail();
    });
    const pay = makeButton(this, GAME_WIDTH / 2, 1170, 280, 74, '交罚金', () => this.payFine(), COLORS.moss);
    sweep.setScrollFactor(0);
    pay.setScrollFactor(0);
    layer.add([sweep, pay]);
  }

  private payFine(): void {
    const fine = fineFor(Math.max(1, this.state.wanted));
    if (this.state.money < fine) {
      this.toast('铜钱不够交罚金');
      if (!this.jailTick) this.arrest();
      return;
    }
    this.state.money -= fine;
    this.releaseJail();
  }

  private releaseJail(): void {
    this.jailTick?.remove(false);
    this.jailTick = undefined;
    this.state.wanted = 0;
    this.state.jailLeft = 0;
    this.state.x = 1760;
    this.state.y = 760;
    this.state.unseen = 0;
    if (blocked(this.state.x, this.state.y)) {
      this.state.x = SPAWN.x;
      this.state.y = SPAWN.y;
    }
    this.closeOverlay();
    this.toast('你从县衙出来了');
    this.persist();
  }

  private openMap(): void {
    if (this.overlay) return;
    const layer = this.hudObject(this.add.container(0, 0).setDepth(120));
    const dim = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.62).setInteractive();
    const mapW = 700;
    const mapH = Math.round((mapW * WORLD_H) / WORLD_W);
    const mapX = GAME_WIDTH / 2;
    const mapY = 520;
    const map = this.add.image(mapX, mapY, 'map_liuxi').setDisplaySize(mapW, mapH);
    const mark = this.add.circle(mapX - mapW / 2 + (this.state.x / WORLD_W) * mapW, mapY - mapH / 2 + (this.state.y / WORLD_H) * mapH, 8, 0xc44536);
    layer.add([dim, map, mark]);
    const marked = new Set(['manor', 'dock', 'reeds', 'yamen', 'shen', 'inn', 'antique', 'fish']);
    POIS.filter((poi) => marked.has(poi.id)).forEach((poi) => {
      const px = mapX - mapW / 2 + (poi.x / WORLD_W) * mapW;
      const py = mapY - mapH / 2 + (poi.y / WORLD_H) * mapH;
      layer.add(this.add.circle(px, py, 4, 0xf0d7a2));
      layer.add(this.add.text(px, py - 12, poi.label, { fontFamily: FONT, fontSize: '15px', color: '#fff6df', stroke: '#1a120c', strokeThickness: 3 }).setOrigin(0.5));
    });
    const close = makeButton(this, GAME_WIDTH / 2, 980, 240, 70, '收起地图', () => this.closeOverlay(), COLORS.moss);
    close.setScrollFactor(0);
    layer.add(close);
    dim.on('pointerup', () => this.closeOverlay());
    this.overlay = layer;
  }

  private openTalk(name: string, line: string, actions: [string, () => void][] = []): void {
    this.closeOverlay();
    const layer = this.hudObject(this.add.container(0, 0).setDepth(120));
    const dim = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.42);
    const panel = makePanel(this, GAME_WIDTH / 2, 1040, 700, 460);
    const portraitKey = name === '赵铁山' ? 'pt_zhao' : name === '沈清寒' ? 'pt_shen' : name === '沈婆婆' ? 'pt_popo' : name === '陆云舟' ? 'pt_lu' : '';
    const titleX = portraitKey ? 190 : 70;
    const title = this.add.text(titleX, 860, name, { fontFamily: FONT, fontSize: '30px', color: COLORS.textDark });
    const body = this.add.text(titleX, 910, line, { fontFamily: FONT, fontSize: '26px', color: '#2a2118', wordWrap: { width: portraitKey ? 490 : 610, useAdvancedWrap: true } });
    layer.add([dim, panel, title, body]);
    if (portraitKey && this.textures.exists(portraitKey)) {
      layer.add(this.add.image(118, 930, portraitKey).setDisplaySize(92, 118));
    }
    const buttons = actions.length > 0 ? actions : ([['继续', () => this.closeOverlay()]] as [string, () => void][]);
    buttons.forEach(([label, fn], index) => {
      const col = index % 2;
      const row = Math.floor(index / 2);
      const btn = makeButton(this, 210 + col * 330, 1120 + row * 84, 280, 68, label, fn, index === 0 ? COLORS.cinnabar : COLORS.moss, 24);
      btn.setScrollFactor(0);
      layer.add(btn);
    });
    this.overlay = layer;
  }

  private closeOverlay(): void {
    this.overlay?.destroy(true);
    this.overlay = undefined;
  }

  private toast(message: string): void {
    const tip = this.hudObject(
      this.add
        .text(GAME_WIDTH / 2, 150, message, {
          fontFamily: FONT,
          fontSize: '24px',
          color: '#fff6df',
          backgroundColor: '#1a120ccc',
          padding: { x: 12, y: 6 },
        })
        .setOrigin(0.5)
        .setDepth(130),
    );
    this.time.delayedCall(1500, () => tip.destroy());
  }

  private slash(): void {
    const g = this.worldObject(this.add.graphics().setDepth(4000));
    const x = this.state.x + this.face * 8;
    const y = this.state.y - 58;
    g.lineStyle(10, 0xfff6dc, 1);
    g.beginPath();
    if (this.face >= 0) g.arc(x, y, 52, -1.15, 0.85, false);
    else g.arc(x, y, 52, Math.PI - 0.85, Math.PI + 1.15, false);
    g.strokePath();
    g.lineStyle(4, 0xe7c27a, 0.9);
    g.beginPath();
    if (this.face >= 0) g.arc(x, y, 40, -0.9, 0.55, false);
    else g.arc(x, y, 40, Math.PI - 0.55, Math.PI + 0.9, false);
    g.strokePath();
    this.tweens.add({ targets: g, alpha: 0, duration: 280, onComplete: () => g.destroy() });
  }

  private burst(x: number, y: number): void {
    for (let i = 0; i < 7; i += 1) {
      const bit = this.worldObject(this.add.circle(x, y, 6 + (i % 3) * 2, i % 2 === 0 ? 0xfff1c2 : 0xe25b3a, 1).setDepth(4001));
      const ang = (Math.PI * 2 * i) / 7;
      this.tweens.add({
        targets: bit,
        x: x + Math.cos(ang) * 42,
        y: y + Math.sin(ang) * 28,
        alpha: 0,
        duration: 320,
        onComplete: () => bit.destroy(),
      });
    }
  }

  private puff(x: number, y: number): void {
    const dust = this.worldObject(this.add.ellipse(x, y, 16, 7, 0xd9c7a4, 0.35).setDepth(y - 1));
    this.tweens.add({ targets: dust, alpha: 0, scaleX: 1.8, duration: 240, onComplete: () => dust.destroy() });
  }

  private floatText(x: number, y: number, text: string): void {
    const node = this.worldObject(this.add.text(x, y, text, { fontFamily: FONT, fontSize: '26px', color: '#ffd0c0', stroke: '#1a120c', strokeThickness: 4 }).setOrigin(0.5).setDepth(2000));
    this.tweens.add({ targets: node, y: y - 36, alpha: 0, duration: 520, onComplete: () => node.destroy() });
  }

  private onDown(pointer: Phaser.Input.Pointer): void {
    if (this.overlay) return;
    if (pointer.x < 280 && pointer.y > GAME_HEIGHT - 340) {
      this.stick.active = true;
      this.onMove(pointer);
      return;
    }
    if (pointer.y > 140 && pointer.y < 1040 && pointer.x > 20) {
      const world = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      this.moveTarget = { x: world.x, y: world.y };
    }
  }

  private onMove(pointer: Phaser.Input.Pointer): void {
    if (!this.stick.active) return;
    const dx = pointer.x - this.stick.ox;
    const dy = pointer.y - this.stick.oy;
    const len = Math.hypot(dx, dy) || 1;
    const max = 58;
    const scale = Math.min(1, max / len);
    const power = len > 12 ? 1 : 0;
    this.stick.x = (dx / len) * scale * power;
    this.stick.y = (dy / len) * scale * power;
    this.knob?.setPosition(this.stick.ox + dx * scale, this.stick.oy + dy * scale);
  }

  private releaseStick(): void {
    this.stick.active = false;
    this.stick.x = 0;
    this.stick.y = 0;
    this.knob?.setPosition(this.stick.ox, this.stick.oy);
  }

  private loadTown(): TownSave {
    try {
      const raw = localStorage.getItem(TOWN_SAVE_KEY);
      if (!raw) return freshTown();
      const loaded = { ...freshTown(), ...(JSON.parse(raw) as TownSave) };
      if (blocked(loaded.x, loaded.y)) {
        loaded.x = SPAWN.x;
        loaded.y = SPAWN.y;
      }
      return loaded;
    } catch {
      return freshTown();
    }
  }

  private persist(): void {
    this.state.carrying = this.carrying;
    localStorage.setItem(TOWN_SAVE_KEY, JSON.stringify(this.state));
  }
}
