import { cargoColors, cargoNames } from './labels';
import { cargoStyle, manilaAsset } from './pieces';
import {
  VoyageDiagram,
  SetupDiagram,
  CrewDiagram,
  InsuranceDiagram,
  PirateDiagram,
  PilotDiagram,
  LoanDiagram,
} from './RuleDiagrams';

export const manilaRulebook = {
  className: 'mn-rulebook',
  summary:
    '成为马尼拉最富有的商人：竞拍港务长、派遣伙伴、投资股份，让每一次进港、失事与冒险为你带来收益。经典版支持 3–5 人。',
  chapters: [
    {
      id: 'mn-goal',
      label: '目标与财富',
      title: '货船改变行情，股份决定最终财富',
      content: (
        <>
          <details>
            <summary>港湾与公开信息</summary>
            <figure className="mn-rule-figure">
              <img
                src={manilaAsset('harbor-v1.webp')}
                alt="原创马尼拉港湾沙盘，水域与码头相连"
              />
              <figcaption>
                公开的港湾承载三艘货船。你持有的股份种类保持秘密，现金与股份张数公开。
              </figcaption>
            </figure>
          </details>
          <p>
            每人以 30
            比索和两张秘密股份开始。货物共有肉豆蔻、丝绸、人参与翡翠，每次只装载其中三种。
          </p>
          <p>
            每航次成功靠港的货物，其股价向上升一档：0 → 5 → 10 → 15 → 20 →
            30。任一货物达到 30，整场结束。
          </p>
          <p>
            最终财富为现金加全部股份的市值，再为每张尚未赎回的抵押股份扣除 15
            比索。最高者获胜，同财富共同获胜。
          </p>
        </>
      ),
    },
    {
      id: 'mn-flow',
      label: '一航次',
      title: '竞拍、装货与派遣',
      content: (
        <>
          <VoyageDiagram />
          <p>
            公开竞价，不限座次。加价后其他人均须重新回应，全部确认不加价后最高者付款。无人出价则港务长留任。港务长可以按当前股价购买一张股份，股价为
            0 时支付 5 比索，也可以不买。
          </p>
          <p>
            港务长选择三种不同货物，分配三船的起点。每船在 0–5
            格，三船起点合计必须为 9。
          </p>
          <SetupDiagram />
          <p>
            派遣从港务长开始，按固定座位顺序进行。4–5 人每人有三名伙伴；3
            人每人有四名，首次航行前多进行一轮派遣。每次派遣可选择一处合法空位并支付费用，也可以只跳过本次派遣，下轮仍可派人。
          </p>
          <p>
            每次航行分别掷三种货物的骰子，按各自点数前进。超过第 13
            格就立即靠港，恰好停在第 13 格仍在海上。第三次航行后，不足第 13
            格的船进入修船坞；恰好在第 13 格的海盗与直接入港例外见下节。
          </p>
        </>
      ),
    },
    {
      id: 'mn-places',
      label: '派遣位置',
      title: '搭船、等待靠港，或经营修船与保险',
      content: (
        <>
          <CrewDiagram />
          <div className="mn-rule-values">
            {(['ginseng', 'nutmeg', 'silk', 'jade'] as const).map(
              (cargo, index) => (
                <span key={cargo} style={cargoStyle(cargoColors[cargo])}>
                  {cargoNames[cargo]}分红池 {[18, 24, 30, 36][index]} ₱
                </span>
              ),
            )}
          </div>
          <p>
            货船上按从便宜到贵的顺序占位。成功靠港时，同船伙伴均分该货物的分红池，每个伙伴分别分红。进修船坞的普通船员没有分红。
          </p>
          <table>
            <caption>港口与修船坞岗位</caption>
            <thead>
              <tr>
                <th>岗位</th>
                <th>费用</th>
                <th>对应船数</th>
                <th>收益</th>
              </tr>
            </thead>
            <tbody>
              {[
                ['A', 4, '至少 1 船', 6],
                ['B', 3, '至少 2 船', 8],
                ['C', 2, '3 船', 15],
              ].map(([name, cost, ships, income]) => (
                <tr key={name}>
                  <th>{name}</th>
                  <td>{cost} ₱</td>
                  <td>{ships}</td>
                  <td>{income} ₱</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>港口按靠港船数结算，修船坞按进入修船坞的船数结算。</p>

          <InsuranceDiagram />
          <p>
            免费派人到保险行，立即领取 10 比索。送修第 1、2、3 艘依次赔 6、8、15
            比索修船费。两艘共赔 14 比索，三艘共赔 29
            比索。先收其他收益，再赔给各坞位的玩家。空岗付给银行，自己的坞位免付。现金不足时必须抵押股份，仍不足由银行补足，不另记欠款。
          </p>
        </>
      ),
    },
    {
      id: 'mn-special',
      label: '海盗与领航',
      title: '第 13 格是海盗的机会',
      content: (
        <>
          <PirateDiagram />
          <h4>第二次航行后：海盗登船</h4>

          <p>
            海盗岗位每位支付 5
            比索，先占船长位再占船员位。第二次航行后，海盗可依序选择停在第 13
            格且有空船位的货船，或留在海盗船。登船无需支付船位费用，之后按普通船员结算。
          </p>
          <h4>第二、三次航行之间：领航</h4>
          <PilotDiagram />
          <p>
            小领航员支付 2 比索，可让一船前进或后退一格；大领航员支付 5
            比索，可调整一船两格，或两船各一格，也可只用部分额度或放弃。领航在第二次航行后的海盗登船之后、第三次航行之前进行，小领航员先于大领航员；不能退到
            0 格之前。领航推到第 13 格不触发海盗，超过第 13 格直接靠港。
          </p>
          <h4>第三次航行后：海盗掠夺</h4>
          <p>
            第三次航行后，仍在海盗船的海盗掠夺恰好停在第 13
            格的货船。原船员没有分红，货物分红池由海盗均分；海盗船长决定掠夺后的船送往港口或修船坞。没有船长时由船员决定。没有海盗时，第三次航行恰好停在第
            13 格的船直接靠港。
          </p>
        </>
      ),
    },
    {
      id: 'mn-credit',
      label: '抵押与数字版',
      title: '抵押股份，保留清楚的债务',
      content: (
        <>
          <LoanDiagram />
          <p>
            每张未抵押股份可以抵押取得 12 比索。赎回同一张股份支付 15
            比索，赎回后该股份公开。抵押股份仍计入终局市值，并为每张未赎回贷款扣除
            15 比索。
          </p>
          <p>
            界面只提供当前规则允许的抵押或赎回时机。支付时现金不足，会进入抵押选择，由本人选择具体股份；资金足够后继续付款。当现金与全部可贷额度仍不足最便宜的空付费岗位时，可以付尽资金，成为保险行以外的任一空付费岗位的盲乘者。
          </p>
          <p>
            点击岗位、货船与领航选项是在编辑草稿，具体确认后才提交。确认后按规则推进掷骰、分红与行情。
          </p>
          <p>
            管理员只看公开信息。手机或电脑上的玩家使用相同权限；规则说明不展示他人的秘密股份。
          </p>
        </>
      ),
    },
  ],
  source: (
    <>
      采用 Manila 经典 2005 版 3–5 人规则。
      <a
        href="https://michalskig.wordpress.com/wp-content/uploads/2010/10/manilaenglishgame_133_gamerules.pdf"
        target="_blank"
        rel="noreferrer"
      >
        Zoch 2005 英文原版规则（PDF镜像）
      </a>
      。具体采用依据与项目解释见项目内《马尼拉》规则来源。插图为项目原创港湾与木船，精确数字和流程由代码排版。数字版的确认、保存及身份边界属于平台实现。
    </>
  ),
};
