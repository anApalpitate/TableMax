import chart from '../../../assets/games/manila/harbor-v1.webp?url';
import boat from '../../../assets/games/manila/boat-portrait-v2.webp?url';
import silk from '../../../assets/games/manila/cargo-silk-v2.webp?url';
import pirate from '../../../assets/games/manila/site-pirate-v2.webp?url';
import pilot from '../../../assets/games/manila/site-pilot-v2.webp?url';
import yard from '../../../assets/games/manila/site-shipyard-v2.webp?url';
import insurance from '../../../assets/games/manila/site-insurance-v2.webp?url';

const guide: [string, string, string][] = [
  [
    chart,
    '3–5 人 · 经营港湾财富',
    '每人从 30 比索和两张秘密股份开始。拿下港务长可以选货和买股；伙伴可占船位或陆上岗位。现金、股份张数与已公开的股份同桌可见。',
  ],
  [
    silk,
    '竞拍与股份',
    '轮到自己时提高出价或退出竞拍。最高者付款并成为港务长；全过则原港务长留任。港务长可买一张股票，按现价支付，最低 5 比索。缺现金时由本人选择抵押股份，每股借 12，赎回付 15 并公开该股。',
  ],
  [
    boat,
    '装货与派遣',
    '从四种货物中选三种，三船起点各在 0–5 格，合计 9 格。港务长先派人，每次一人。三人局首掷前派两轮，其他情况每次航行前派一轮。选择岗位后核对费用再确认；放弃派遣会跳过本航次余下派遣。',
  ],
  [
    pirate,
    '海盗与第 13 格',
    '货船按各自骰点前进，超过 13 就入港。第二掷后恰在 13 时，海盗可依次免费登上有空位的船，也可留守。末掷后恰在 13 的船由留守海盗掠夺，原船员无分红，由船长或唯一海盗决定送港还是送修。无海盗则直接入港。',
  ],
  [
    pilot,
    '领航改变一两格',
    '最后一次派遣后，小领航可调整一艘船 1 格，再由大领航调整一艘船至多 2 格，或两艘各 1 格。可少用或跳过，最低退到 0。领航停在 13 不触发海盗，超过 13 直接入港。',
  ],
  [
    yard,
    '靠港、送修与分红',
    '普通进港船由伙伴平分货物分红。肉豆蔻 24、丝绸 30、人参 18、翡翠 36。末掷后未到 13 的船送修。按抵达各处的船数依次启用 A、B、C，岗位费用为 4、3、2，触发后各得 6、8、15 比索。',
  ],
  [
    insurance,
    '保险、欠款与盲乘',
    '占保险行免费并先收 10。送修时按船数赔 6、8、15，空坞也须赔，自己的坞位免赔。先结其他收益，再抵押股份补足，最后由银行补差额。如果连最便宜的空付费岗位也付不起，可付尽现金与授信盲乘。',
  ],
  [
    silk,
    '下一航次与终局',
    '每次进港使对应货物的股价升一档：0、5、10、15、20、30。未到终局时，由上任港务长先叫价。任一股到 30 即公开所有股份，财富等于现金加股份市值、再扣每张未赎回抵押股 15 比索。财富最高者获胜，同分并列。',
  ],
];

export default guide;
