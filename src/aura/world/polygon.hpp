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
} // namespace aura::world
