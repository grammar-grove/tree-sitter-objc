@interface A
- (void)foo AF_API_UNAVAILABLE(macos);
//          ^ attribute
@end
typedef int T AF_SWIFT(x);
//            ^ attribute
