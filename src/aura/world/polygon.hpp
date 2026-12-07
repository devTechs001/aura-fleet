#pragma once
// Shared planar footprint geometry. Simple rings only (no holes/overhangs).
// Used by source-building loading and circle contact, independently of shell.
#include <algorithm>
#include <array>
#include <cmath>
#include <limits>
#include <vector>

namespace aura::world {
using Point2 = std::array<double, 2>;
using Polygon2 = std::vector<Point2>;

inline double cross2(const Point2& a, const Point2& b, const Point2& c) {
    return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
}
inline double polygonArea2(const Polygon2& p) {
    double area = 0;
    if (p.empty()) return 0;
    // Subtract origin to avoid cancellation far from the world origin.
    for (std::size_t i=1; i+1<p.size(); ++i) area += cross2(p[0],p[i],p[i+1]);
    return area;
}
inline bool onSegment2(const Point2& a, const Point2& b, const Point2& p) {
    constexpr double e=1e-8;
    return std::fabs(cross2(a,b,p))<e && p[0]>=std::min(a[0],b[0])-e &&
        p[0]<=std::max(a[0],b[0])+e && p[1]>=std::min(a[1],b[1])-e && p[1]<=std::max(a[1],b[1])+e;
}
inline bool segmentsIntersect2(const Point2& a,const Point2& b,const Point2& c,const Point2& d) {
    const double u=cross2(a,b,c),v=cross2(a,b,d),w=cross2(c,d,a),z=cross2(c,d,b);
    return (((u>0&&v<0)||(u<0&&v>0))&&((w>0&&z<0)||(w<0&&z>0))) ||
        onSegment2(a,b,c)||onSegment2(a,b,d)||onSegment2(c,d,a)||onSegment2(c,d,b);
}
inline bool validPolygon2(const Polygon2& p) {
    if(p.size()<3 || p.size()>512) return false;
    for(std::size_t i=0;i<p.size();++i) {
        const auto& a=p[i]; const auto& b=p[(i+1)%p.size()];
        if(!std::isfinite(a[0])||!std::isfinite(a[1]) ||
           std::hypot(b[0]-a[0],b[1]-a[1])<1e-6) return false;
        // Reject immediate backtracking on an otherwise adjacent edge.
        const auto& c=p[(i+2)%p.size()];
        if(std::fabs(cross2(a,b,c))<1e-8 &&
           (b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1])<0) return false;
        for(std::size_t j=i+1;j<p.size();++j) {
            if(j==i+1 || (i==0 && j==p.size()-1)) continue;
            if(segmentsIntersect2(a,b,p[j],p[(j+1)%p.size()])) return false;
        }
    }
    return std::isfinite(polygonArea2(p)) && std::fabs(polygonArea2(p))>0.02;
}

struct PolygonContact {
    bool hit{false};
    double nx{0},ny{0},penetration{0};
};

// Unit outward normal and minimum translation for a circle against a simple
// solid footprint. Handles inside centres, concave cut-outs and either winding.
// No swept collision: fast tunneling needs the later full 3D contact authority.
inline PolygonContact circlePolygonContact(const Polygon2& p,double x,double y,double radius) {
    PolygonContact out;
    if(p.size()<3 || !std::isfinite(x)||!std::isfinite(y)||!std::isfinite(radius)||radius<0) return out;
    bool inside=false;
    double best=std::numeric_limits<double>::max(),qx=0,qy=0,ex=0,ey=0;
    for(std::size_t i=0,j=p.size()-1;i<p.size();j=i++) {
        const auto& a=p[j];const auto& b=p[i];
        if((a[1]>y)!=(b[1]>y) && x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]) inside=!inside;
        const double dx=b[0]-a[0],dy=b[1]-a[1],len2=dx*dx+dy*dy;
        const double t=len2>1e-18 ? std::clamp(((x-a[0])*dx+(y-a[1])*dy)/len2,0.0,1.0):0;
        const double px=a[0]+t*dx,py=a[1]+t*dy,d2=(x-px)*(x-px)+(y-py)*(y-py);
        if(d2<best) {best=d2;qx=px;qy=py;ex=dx;ey=dy;}
    }
    const double distance=std::sqrt(best);
    if(!inside && distance>=radius) return out;
    out.hit=true;
    out.penetration=inside ? radius+distance : radius-distance;
    if(distance>1e-10) {
        out.nx=(inside ? qx-x : x-qx)/distance;
        out.ny=(inside ? qy-y : y-qy)/distance;
    } else {
        const double len=std::max(1e-12,std::hypot(ex,ey));
        const double sign=polygonArea2(p)>0?1.0:-1.0;
        out.nx=sign*ey/len;out.ny=-sign*ex/len;
    }
    return out;
}

// ---------------------------------------------------------- swept contact
// Fast motion used to tunnel through walls: the discrete probe above only
// tests the settled position. These sweeps test the whole step displacement
// (circle = vehicle collision radius) so contact cannot be skipped at any
// speed. Deterministic pure functions.
struct SweepContact {
    bool hit{false};
    double toi{1.0};        // first contact fraction along (dx,dy), in [0,1]
    double nx{0},ny{0};     // outward contact normal at the impact point
    double penetration{0};  // overlap depth when hit
};

// Exact: circle swept along (dx,dy) against a static disc. Earliest root of
// |P(t)-C|^2 = (r+cr)^2 in [0,1] (quadratic; no sampling).
inline SweepContact sweepCircleDisc(double x,double y,double dx,double dy,
                                    double radius,double cx,double cy,double cr) {
    SweepContact out;
    if(!std::isfinite(x)||!std::isfinite(y)||!std::isfinite(dx)||!std::isfinite(dy)||
       !std::isfinite(radius)||radius<0||!std::isfinite(cx)||!std::isfinite(cy)||
       !std::isfinite(cr)||cr<0) return out;
    const double rSum=radius+cr, ex=x-cx, ey=y-cy;
    const double a=dx*dx+dy*dy, b=2*(ex*dx+ey*dy), c=ex*ex+ey*ey-rSum*rSum;
    if(c<=0.0){ // already overlapping: contact at t=0 with the centre normal
        out.hit=true;out.toi=0.0;
        const double d=std::max(std::sqrt(ex*ex+ey*ey),1e-9);
        out.nx=ex/d;out.ny=ey/d;out.penetration=rSum-d;
        return out;
    }
    if(a<1e-18) return out; // stationary and clear
    const double disc=b*b-4*a*c;
    if(disc<0.0) return out;
    const double sq=std::sqrt(disc), t1=(-b-sq)/(2*a), t2=(-b+sq)/(2*a);
    double t=t1;
    if(t<0.0) t=t2;
    if(t<0.0||t>1.0) return out;
    out.hit=true;out.toi=t;
    const double px=x+t*dx-cx, py=y+t*dy-cy;
    const double d=std::max(std::sqrt(px*px+py*py),1e-9);
    out.nx=px/d;out.ny=py/d;out.penetration=0.0;
    return out;
}

// Swept circle vs simple solid polygon: capsule motion (start/end overlap OR
// the path passing within radius of any edge). Earliest time-of-impact is
// bracketed by a uniform scan and refined by bisection on the exact discrete
// probe, so concave footprints and edge clips behave the same way.
inline SweepContact sweepCirclePolygon(const Polygon2& p,double x,double y,
                                       double dx,double dy,double radius) {
    SweepContact out;
    if(p.size()<3||!std::isfinite(x)||!std::isfinite(y)||!std::isfinite(dx)||
       !std::isfinite(dy)||!std::isfinite(radius)||radius<0) return out;
    const PolygonContact start=circlePolygonContact(p,x,y,radius);
    if(start.hit){out.hit=true;out.toi=0;out.nx=start.nx;out.ny=start.ny;
                  out.penetration=start.penetration;return out;}
    const PolygonContact end=circlePolygonContact(p,x+dx,y+dy,radius);
    // Capsule test: does the motion segment pass within radius of any edge
    // (or cross the boundary)? Segment-segment squared distance, analytic.
    bool clipped=end.hit;
    if(!clipped){
        auto ptSeg=[&](double px,double py,double ax,double ay,double bx,double by){
            const double ex=bx-ax,ey=by-ay,len2=ex*ex+ey*ey;
            const double t=len2>1e-18?std::clamp(((px-ax)*ex+(py-ay)*ey)/len2,0.0,1.0):0.0;
            const double qx=px-(ax+t*ex),qy=py-(ay+t*ey);
            return qx*qx+qy*qy;
        };
        for(std::size_t i=0,j=p.size()-1;i<p.size();j=i++){
            const double ax=p[j][0],ay=p[j][1],bx=p[i][0],by=p[i][1];
            // Segment-segment distance covers every closest pair: the four
            // endpoint-to-segment minima plus the interior-interior solve.
            double best=ptSeg(x,y,ax,ay,bx,by);
            best=std::min(best,ptSeg(x+dx,y+dy,ax,ay,bx,by));
            best=std::min(best,ptSeg(ax,ay,x,y,x+dx,y+dy));
            best=std::min(best,ptSeg(bx,by,x,y,x+dx,y+dy));
            const double ex=bx-ax,ey=by-ay,a=ex*ex+ey*ey,b=ex*dx+ey*dy,c=dx*dx+dy*dy;
            const double d0=ex*(x-ax)+ey*(y-ay),d1=dx*(x-ax)+dy*(y-ay);
            const double den=a*c-b*b;
            if(std::fabs(den)>1e-12){
                const double s=std::clamp((c*d0-b*d1)/den,0.0,1.0);
                const double t=std::clamp((b*d0-a*d1)/den,0.0,1.0);
                if(s>0.0&&s<1.0&&t>0.0&&t<1.0){
                    const double qx=ax+s*ex-(x+t*dx),qy=ay+s*ey-(y+t*dy);
                    best=std::min(best,qx*qx+qy*qy);
                }
            }
            if(best<radius*radius){clipped=true;break;}
        }
    }
    if(!clipped) return out;
    out.hit=true;
    // Bracket the EARLIEST overlap along the motion, then bisect inside it.
    {
        constexpr int kScan=64;
        double lo=0.0, hi=-1.0;
        for(int k=1;k<=kScan;k++){
            const double t=static_cast<double>(k)/kScan;
            if(circlePolygonContact(p,x+t*dx,y+t*dy,radius).hit){hi=t;break;}
            lo=t;
        }
        if(hi<0.0) out.toi=0.0;
        else{
            for(int it=0;it<24;it++){
                const double mid=0.5*(lo+hi);
                if(circlePolygonContact(p,x+mid*dx,y+mid*dy,radius).hit) hi=mid;
                else lo=mid;
            }
            out.toi=hi;
        }
    }
    const PolygonContact at=circlePolygonContact(p,x+out.toi*dx,y+out.toi*dy,radius);
    out.nx=at.hit?at.nx:-dx; out.ny=at.hit?at.ny:-dy;
    if(!at.hit){const double dl=std::max(std::hypot(dx,dy),1e-9);out.nx=-dx/dl;out.ny=-dy/dl;}
    out.penetration=at.penetration;
    return out;
}
} // namespace aura::world
