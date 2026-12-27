using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Windows.Forms;

namespace TableMax.Desktop
{
    // Shared by the installed entry and the native host. There is no
    // fabricated percentage: only a change of phase when the host takes over.
    internal sealed class StartupFeedback : Form
    {
        private readonly Timer clock = new Timer { Interval = 70 };
        private readonly string stage;
        private readonly string heading;
        private int tick;
        public StartupFeedback(bool updateRequest, bool launcher = false)
        {
            heading = updateRequest ? "正在打开程序更新" : "正在启动 TableMax";
            stage = launcher ? (updateRequest ? "已有窗口将直接显示更新面板" : "正在核对本地文件") :
                (updateRequest ? "正在连接本机服务" : "正在准备大厅和牌桌");
            Text = heading + " · " + stage;
            AccessibleName = Text;
            AutoScaleMode = AutoScaleMode.Dpi;
            AutoScaleDimensions = new SizeF(96, 96);
            ClientSize = new Size(510, 190);
            FormBorderStyle = FormBorderStyle.None;
            StartPosition = FormStartPosition.CenterScreen;
            ControlBox = false;
            DoubleBuffered = true;
            BackColor = Color.FromArgb(252, 247, 229);
            clock.Tick += delegate { tick = (tick + 1) % 80; Invalidate(); };
            if (SystemInformation.IsMenuAnimationEnabled) clock.Start();
        }
        protected override void Dispose(bool disposing)
        {
            if (disposing) clock.Dispose();
            base.Dispose(disposing);
        }
        protected override void OnPaint(PaintEventArgs e)
        {
            var g = e.Graphics;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.ScaleTransform(ClientSize.Width / 510f, ClientSize.Height / 190f);
            var ink = Color.FromArgb(16, 63, 58);
            var gold = Color.FromArgb(240, 183, 78);
            using (var backdrop = new LinearGradientBrush(new Rectangle(0,0,510,190), Color.FromArgb(255,253,242), BackColor, 35f))
            using (var felt = new LinearGradientBrush(new Rectangle(0,0,180,190), Color.FromArgb(34,116,94), ink, 75f))
            using (var outline = new Pen(ink,2))
            using (var brass = new Pen(gold,1.7f))
            using (var title = new Font("Segoe UI",34,FontStyle.Bold, GraphicsUnit.Pixel))
            using (var message = new Font("Microsoft YaHei UI",19,FontStyle.Bold,GraphicsUnit.Pixel))
            using (var detail = new Font("Microsoft YaHei UI",16,FontStyle.Regular,GraphicsUnit.Pixel))
            using (var dark = new SolidBrush(ink))
            using (var muted = new SolidBrush(Color.FromArgb(67,96,85)))
            using (var accent = new SolidBrush(gold))
            {
                g.FillRectangle(backdrop,0,0,510,190);
                g.FillRectangle(felt,0,0,182,190);
                g.DrawRectangle(brass,8,8,166,174);
                g.DrawEllipse(brass,26,30,130,130);
                for (int i = 0; i < 3; i++)
                {
                    var state = g.Save();
                    g.TranslateTransform(89,122);
                    g.RotateTransform((i-1)*24);
                    g.FillRectangle(dark,-28,-78,56,90);
                    g.FillRectangle(Brushes.Ivory,-28,-82,56,88);
                    using (var face = new SolidBrush(new[]{Color.FromArgb(203,84,54),gold,Color.FromArgb(25,113,105)}[i]))
                        g.FillRectangle(face,-24,-78,48,80);
                    g.DrawRectangle(brass,-20,-74,40,72);
                    g.FillPolygon(Brushes.Ivory,new Point[]{new Point(0,-59),new Point(14,-39),new Point(0,-19),new Point(-14,-39)});
                    g.Restore(state);
                }
                g.FillEllipse(dark,88,92,60,60);
                g.FillEllipse(accent,88,88,60,60);
                g.FillEllipse(dark,93,93,50,50);
                for (int i=0;i<5;i++)
                    g.FillEllipse(accent,114 + new[]{-11,11,0,-11,11}[i],114 + new[]{-11,-11,0,11,11}[i],8,8);
                g.DrawString("TableMax", title, dark,207,23);
                g.DrawString(heading, message, dark,209,77);
                g.DrawString(stage,detail,muted,210,112);
                g.FillRectangle(dark,213,154,262,4);
                var x = 213f + 102f * (1f - (float)Math.Cos(tick * Math.PI / 40));
                g.FillRectangle(accent,x,154,58,4);
                g.DrawRectangle(outline,1,1,508,188);
            }
        }
    }
}
